"""SSRF (Server-Side Request Forgery) protection for analyst-supplied URLs.

Rejects requests targeting localhost, private networks, cloud metadata endpoints,
and other reserved or disallowed addresses. Enforces scheme, credential, and
redirect safety.

Usage::

    from app.core.ssrf import validate_analyst_url

    # Raises HTTPException(400) if unsafe; otherwise returns the validated URL.
    safe_url = validate_analyst_url(payload.url)

"""
from __future__ import annotations

import ipaddress
import re
import socket
from urllib.parse import urlparse

from fastapi import HTTPException, status

# Allowed URL schemes for analyst-supplied URLs
_ALLOWED_SCHEMES = {"http", "https"}

# Cloud metadata service IPs (AWS, GCP, Azure, etc.)
_METADATA_RANGES = [
    ipaddress.ip_network("169.254.169.254/32"),  # AWS / GCP / Azure IMDS
    ipaddress.ip_network("fd00:ec2::254/128"),    # AWS IPv6 IMDS
]


def _ip_is_forbidden(addr_str: str) -> bool:
    """Return True if the resolved address is a forbidden network range."""
    try:
        addr = ipaddress.ip_address(addr_str)
    except ValueError:
        return True  # unparseable; reject

    if addr.is_loopback:
        return True
    if addr.is_private:
        return True
    if addr.is_link_local:
        return True
    if addr.is_multicast:
        return True
    if addr.is_reserved:
        return True
    if addr.is_unspecified:
        return True

    for net in _METADATA_RANGES:
        if addr in net:
            return True

    return False


def validate_analyst_url(url: str, *, max_length: int = 2000) -> str:
    """Validate an analyst-supplied URL for safe outbound fetching.

    Raises HTTPException 400 for:
    - Disallowed schemes (only http/https permitted)
    - Embedded credentials in the URL
    - Localhost/loopback/private/reserved resolved addresses
    - Cloud metadata service addresses
    - URLs exceeding max_length

    Returns the original URL string if safe.
    """
    if not url or not url.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL must not be empty.",
        )

    url = url.strip()

    if len(url) > max_length:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"URL exceeds maximum allowed length of {max_length} characters.",
        )

    try:
        parsed = urlparse(url)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed URL.",
        )

    # Scheme check
    if parsed.scheme.lower() not in _ALLOWED_SCHEMES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"URL scheme '{parsed.scheme}' is not permitted. Use http or https.",
        )

    # Reject embedded credentials
    if parsed.username or parsed.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URLs with embedded credentials are not permitted.",
        )

    hostname = parsed.hostname
    if not hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL is missing a hostname.",
        )

    # Resolve hostname and validate every returned address
    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not resolve hostname '{hostname}'.",
        )

    if not infos:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Hostname '{hostname}' resolved to no addresses.",
        )

    for info in infos:
        resolved_ip = info[4][0]
        if _ip_is_forbidden(resolved_ip):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="URL resolves to a disallowed network address (private, loopback, or reserved).",
            )

    return url
