"""Read-only chain access through web3.py JSON-RPC. Never signs or holds keys."""
import json
from pathlib import Path
from typing import Any

from ..config import settings

ABI_PATH = Path(__file__).resolve().parent.parent / "contracts" / "CertiChain.json"


class ChainUnavailable(Exception):
    pass


def _load_abi() -> list[dict[str, Any]]:
    return json.loads(ABI_PATH.read_text())["abi"]


def _web3():
    from web3 import Web3

    return Web3(Web3.HTTPProvider(settings.rpc_url, request_kwargs={"timeout": 8}))


def _contract():
    from web3 import Web3

    w3 = _web3()
    if not w3.is_connected():
        raise ChainUnavailable("RPC endpoint is not reachable")
    address = Web3.to_checksum_address(settings.contract_address)
    return w3, w3.eth.contract(address=address, abi=_load_abi())


def _hex(value: Any) -> str:
    """web3 v7 HexBytes.hex() omits the 0x prefix - normalise to 0x + 64 hex."""
    text = value.hex() if hasattr(value, "hex") else str(value)
    return text if text.startswith("0x") else "0x" + text


def _format_cert(raw: tuple) -> dict[str, Any]:
    return {
        "cert_id": raw[0],
        "cert_hash": _hex(raw[1]),
        "issuer": raw[2],
        "issued_at": int(raw[3]),
        "revoked": bool(raw[4]),
        "revoked_at": int(raw[5]),
        "metadata_uri": raw[6],
    }


def get_chain_info() -> dict[str, Any]:
    info: dict[str, Any] = {
        "configured": settings.chain_configured,
        "chain_id": settings.chain_id or None,
        "contract_address": settings.contract_address or None,
        "block_number": None,
        "reachable": None,
    }
    if not settings.chain_configured:
        return info
    try:
        w3, _ = _contract()
        info["block_number"] = w3.eth.block_number
        if not settings.chain_id:
            info["chain_id"] = w3.eth.chain_id
        info["reachable"] = True
    except Exception as exc:  # noqa: BLE001
        info["reachable"] = False
        info["error"] = str(exc)[:200]
    return info


def get_certificate_on_chain(cert_id: str) -> dict[str, Any] | None:
    """Returns the on-chain record or None when the ID is not registered."""
    from web3.exceptions import ContractLogicError

    w3, contract = _contract()
    try:
        raw = contract.functions.getCertificate(cert_id).call()
    except ContractLogicError:
        return None
    except ValueError as exc:
        # web3 raises ValueError for reverted calls on some provider versions
        if "revert" in str(exc).lower() or "execution reverted" in str(exc).lower():
            return None
        raise ChainUnavailable(str(exc)) from exc
    return _format_cert(raw)


def get_cert_id_by_hash(file_hash: str) -> str | None:
    _, contract = _contract()
    try:
        found = contract.functions.getCertificateIdByHash(file_hash).call()
        return found or None
    except Exception as exc:  # noqa: BLE001
        raise ChainUnavailable(str(exc)) from exc


def is_authorized_institution(address: str) -> bool | None:
    try:
        _, contract = _contract()
        return bool(contract.functions.authorizedInstitutions(address).call())
    except Exception:  # noqa: BLE001
        return None


def get_transaction_receipt(tx_hash: str) -> dict[str, Any] | None:
    try:
        w3, _ = _contract()
        receipt = w3.eth.get_transaction_receipt(tx_hash)
    except Exception:  # noqa: BLE001
        return None
    if receipt is None:
        return None
    return {
        "status": receipt.get("status"),
        "block_number": receipt.get("blockNumber"),
        "from": receipt.get("from"),
        "to": receipt.get("to"),
    }
