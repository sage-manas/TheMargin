# SCons profile for the game's web export template (ADR-0016, TDD §5.1).
# Builds only what a single-threaded, 2D, GL Compatibility game uses; the stock
# template carries 3D, XR, video, networking and the advanced text server.
#
# Built by .github/actions/web-template (cached by this file's hash) or, by
# hand, infrastructure/scripts/build-web-template.sh. Changing anything here
# rebuilds the template in CI; the browser tests then play the game on it.
#
# Before the game starts using an engine feature, check it is built here:
#   - a module listed below, or
#   - a class outside disable_3d / disable_advanced_gui (RichTextLabel,
#     PopupMenu, OptionButton, TextEdit, dialogs and the like are out).

# platform, target and lto are passed on the command line by the build
# script: SCons reads them before it loads this file.
threads = "no"
optimize = "size"
production = "yes"
debug_symbols = "no"
deprecated = "no"
# javascript_eval stays on (the default): "no" removes the whole JavaScript
# object interface, not just eval, and the web bridge and save mirror need
# JavaScriptBridge.get_interface. The site's CSP forbids eval (TDD §6).

disable_3d = "yes"
disable_physics_3d = "yes"
disable_navigation_2d = "yes"
disable_navigation_3d = "yes"
disable_xr = "yes"
disable_advanced_gui = "yes"

# Modules: none unless listed.
modules_enabled_by_default = "no"
module_gdscript_enabled = "yes"
module_regex_enabled = "yes"  # save validation, word slots
module_godot_physics_2d_enabled = "yes"
module_freetype_enabled = "yes"  # the engine's default font
module_text_server_fb_enabled = "yes"  # Latin-script text; no HarfBuzz/ICU
