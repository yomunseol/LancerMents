use tauri::webview::{NewWindowResponse, WebviewWindowBuilder};
#[cfg(target_os = "macos")]
use tauri::menu::Menu;
use tauri::{Manager, Url};

// VERIFY: keep these in sync with the deployed URL in tauri.conf.json.
const INTERNAL_HOSTS: [&str; 4] = [
    "lancerments.online",
    "www.lancerments.online",
    "lancerments.vercel.app",
    "lancerments-git-deployedapp-yomun-s-personal-team.vercel.app",
];

fn is_internal_url(url: &Url) -> bool {
    if !matches!(url.scheme(), "http" | "https") {
        return false;
    }

    let Some(host) = url.host_str() else {
        return false;
    };

    INTERNAL_HOSTS.contains(&host)
         || host.ends_with(".lancerments.online") || host.ends_with(".vercel.app")
}

fn open_external(url: &Url) {
    if let Err(error) = open::that(url.as_str()) {
        eprintln!("Failed to open external URL {url}: {error}");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // macOS routes Cmd+C/V/X/A/Z through the native Edit menu. Set the
            // default menu explicitly so its predefined Undo, Redo, Cut, Copy,
            // Paste, and Select All items stay available in the webview window.
            #[cfg(target_os = "macos")]
            app.set_menu(Menu::default(app.handle())?)?;

            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let window_config = app
                .config()
                .app
                .windows
                .first()
                .cloned()
                .expect("missing main window configuration in tauri.conf.json");

            WebviewWindowBuilder::from_config(app.handle(), &window_config)?
                .on_navigation(|url| {
                    if is_internal_url(url) {
                        return true;
                    }
                    open_external(url);
                    false
                })
                .on_new_window(|url, _features| {
                    if !is_internal_url(&url) {
                        open_external(&url);
                    }
                    NewWindowResponse::Deny
                })
                .build()?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}