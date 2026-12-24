import os

application = defines.get("app", "src-tauri/target/universal-apple-darwin/release/bundle/macos/LancerMents.app")
appname = os.path.basename(application)

# Volume format & icon
format = "UDZO"
size = None
icon = "src-tauri/icons/macos/icon.icns"

# Contents
files = [application]
symlinks = {"Applications": "/Applications"}

# Window & Retina background
background = "src-tauri/icons/macos/dmg-bg.tiff"
window_rect = ((100, 100), (660, 400))
default_view = "icon-view"
show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False
icon_size = 128
text_size = 14

# Icon coordinates
icon_locations = {
    appname: (180, 170),
    "Applications": (480, 170),
}