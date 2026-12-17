"""Enable MCP for Blender addon and start its socket server on 127.0.0.1:9876."""
import addon_utils
import bpy

addon_utils.enable("blender_mcp", default_set=True, persistent=True)


def _start_server():
    try:
        if hasattr(bpy.ops, "blendermcp") and hasattr(bpy.ops.blendermcp, "start_server"):
            bpy.ops.blendermcp.start_server()
            print("[start_blender_mcp] Started blendermcp.start_server()")
        else:
            # Inspect operators under bpy.ops for mcp
            for mod_name in dir(bpy.ops):
                if "mcp" in mod_name.lower():
                    mod = getattr(bpy.ops, mod_name)
                    for op_name in dir(mod):
                        if "start" in op_name.lower() or "connect" in op_name.lower():
                            getattr(mod, op_name)()
                            print(f"[start_blender_mcp] Started {mod_name}.{op_name}()")
    except Exception as exc:
        print(f"[start_blender_mcp] Failed to start server: {exc}")
    return None


bpy.app.timers.register(_start_server, first_interval=1.0)
