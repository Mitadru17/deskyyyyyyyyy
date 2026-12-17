"""Real stdio MCP protocol verification (and optional --e2e remote generation check)."""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from mcp import ClientSession
from mcp.client.stdio import StdioServerParameters, stdio_client

MCP_DIR = Path(__file__).resolve().parent.parent
VENV_PY = MCP_DIR / ".venv" / "Scripts" / "python.exe"
SERVER_PY = MCP_DIR / "server.py"

EXPECTED_TOOLS = {
    "hunyuan_check_status",
    "hunyuan_discover_api",
    "hunyuan_update_endpoint",
    "hunyuan_generate_shape",
    "hunyuan_generate_textured",
    "hunyuan_generate_variants",
    "hunyuan_batch_generate",
    "hunyuan_get_job_status",
    "hunyuan_list_jobs",
    "hunyuan_cancel_job",
    "hunyuan_download_model",
    "hunyuan_inspect_mesh",
    "hunyuan_list_assets",
    "hunyuan_compare_assets",
}


async def run_checks(run_e2e: bool, image_path: str | None) -> int:
    params = StdioServerParameters(command=str(VENV_PY), args=[str(SERVER_PY)], cwd=str(MCP_DIR))
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            init_res = await session.initialize()
            print("MCP INITIALIZE OK:", init_res.server_info.name)

            tools_res = await session.list_tools()
            names = {t.name for t in tools_res.tools}
            missing = EXPECTED_TOOLS - names
            if missing:
                print("MISSING TOOLS:", missing)
                return 1
            print(f"TOOLS DISCOVERED ({len(names)}): {sorted(names)}")

            status_res = await session.call_tool("hunyuan_check_status", {})
            status_json = json.loads(status_res.content[0].text)
            print("STATUS CHECK:", json.dumps(status_json, indent=2))
            if not status_json.get("connected"):
                print("ERROR: Remote Hunyuan3D endpoint not connected.")
                return 2

            api_res = await session.call_tool("hunyuan_discover_api", {"refresh": False})
            api_json = json.loads(api_res.content[0].text)
            print("API ENDPOINTS:", list(api_json.get("named_endpoints", {}).keys()))

            if run_e2e:
                ref = image_path or r"d:\code\deskkkkky\references\concepts\04_star_plush_provisional.png"
                print(f"RUNNING E2E SHAPE GENERATION (fast_preview) FOR: {ref}")
                gen_res = await session.call_tool(
                    "hunyuan_generate_shape",
                    {
                        "image_path": ref,
                        "preset": "fast_preview",
                        "asset_name": "test_star_plush_preview",
                        "seed": 1234,
                        "randomize_seed": False,
                    },
                )
                gen_json = json.loads(gen_res.content[0].text)
                print("E2E GENERATION RESULT:", json.dumps(gen_json, indent=2))

                if gen_json.get("status") == "duplicate_cached":
                    model_path = gen_json["cached_job"]["outputs"]["primary_model_path"]
                else:
                    model_path = gen_json["primary_model_path"]

                insp_res = await session.call_tool("hunyuan_inspect_mesh", {"mesh_path": model_path})
                print("E2E MESH INSPECTION:", insp_res.content[0].text)

    return 0


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--e2e", action="store_true", help="Run a fast_preview generation + mesh inspect over MCP stdio")
    p.add_argument("--image", default=None)
    args = p.parse_args()
    return asyncio.run(run_checks(args.e2e, args.image))


if __name__ == "__main__":
    raise SystemExit(main())
