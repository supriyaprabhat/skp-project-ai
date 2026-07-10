#[cfg(target_os = "windows")]
mod platform {
    use std::{error::Error, ffi::c_void, fmt, path::PathBuf, ptr};

    const BIF_RETURNONLYFSDIRS: u32 = 0x0000_0001;
    const BIF_EDITBOX: u32 = 0x0000_0010;
    const BIF_NEWDIALOGSTYLE: u32 = 0x0000_0040;
    const MAX_PATH: usize = 260;
    const OFN_FILEMUSTEXIST: u32 = 0x0000_1000;
    const OFN_PATHMUSTEXIST: u32 = 0x0000_0800;

    #[repr(C)]
    struct OpenFileNameW {
        l_struct_size: u32,
        hwnd_owner: *mut c_void,
        h_instance: *mut c_void,
        lpstr_filter: *const u16,
        lpstr_custom_filter: *mut u16,
        n_max_cust_filter: u32,
        n_filter_index: u32,
        lpstr_file: *mut u16,
        n_max_file: u32,
        lpstr_file_title: *mut u16,
        n_max_file_title: u32,
        lpstr_initial_dir: *const u16,
        lpstr_title: *const u16,
        flags: u32,
        n_file_offset: u16,
        n_file_extension: u16,
        lpstr_def_ext: *const u16,
        l_cust_data: isize,
        lpfn_hook: *mut c_void,
        lp_template_name: *const u16,
        pv_reserved: *mut c_void,
        dw_reserved: u32,
        flags_ex: u32,
    }

    #[repr(C)]
    struct BrowseInfoW {
        hwnd_owner: *mut c_void,
        pidl_root: *const c_void,
        psz_display_name: *mut u16,
        lpsz_title: *const u16,
        ul_flags: u32,
        lpfn: Option<unsafe extern "system" fn(*mut c_void, u32, isize, isize) -> i32>,
        l_param: isize,
        i_image: i32,
    }

    #[link(name = "shell32")]
    unsafe extern "system" {
        fn SHBrowseForFolderW(lpbi: *mut BrowseInfoW) -> *mut c_void;
        fn SHGetPathFromIDListW(pidl: *const c_void, pszPath: *mut u16) -> i32;
    }

    #[link(name = "comdlg32")]
    unsafe extern "system" {
        fn GetOpenFileNameW(open_file_name: *mut OpenFileNameW) -> i32;
    }

    #[link(name = "ole32")]
    unsafe extern "system" {
        fn CoTaskMemFree(pv: *mut c_void);
    }

    #[derive(Debug)]
    pub struct DialogError(String);

    impl fmt::Display for DialogError {
        fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
            write!(formatter, "{}", self.0)
        }
    }

    impl Error for DialogError {}

    pub fn pick_folder(title: &str) -> Result<Option<String>, DialogError> {
        let mut display_name = [0u16; MAX_PATH];
        let title = to_wide(title);
        let mut browse_info = BrowseInfoW {
            hwnd_owner: ptr::null_mut(),
            pidl_root: ptr::null(),
            psz_display_name: display_name.as_mut_ptr(),
            lpsz_title: title.as_ptr(),
            ul_flags: BIF_RETURNONLYFSDIRS | BIF_EDITBOX | BIF_NEWDIALOGSTYLE,
            lpfn: None,
            l_param: 0,
            i_image: 0,
        };

        let item_list = unsafe { SHBrowseForFolderW(&mut browse_info) };

        if item_list.is_null() {
            return Ok(None);
        }

        let mut path_buffer = [0u16; MAX_PATH];
        let result = unsafe { SHGetPathFromIDListW(item_list, path_buffer.as_mut_ptr()) };
        unsafe { CoTaskMemFree(item_list) };

        if result == 0 {
            return Err(DialogError(
                "Selected folder path could not be resolved.".to_string(),
            ));
        }

        let end = path_buffer
            .iter()
            .position(|character| *character == 0)
            .unwrap_or(path_buffer.len());
        let selected = String::from_utf16_lossy(&path_buffer[..end]);

        if selected.trim().is_empty() {
            return Ok(None);
        }

        Ok(Some(PathBuf::from(selected).to_string_lossy().to_string()))
    }

    pub fn pick_zip_file(title: &str) -> Result<Option<String>, DialogError> {
        pick_file(
            title,
            "ZIP Templates (*.zip)\0*.zip\0All Files (*.*)\0*.*\0",
        )
    }

    pub fn pick_any_file(title: &str) -> Result<Option<String>, DialogError> {
        pick_file(
            title,
            "Command Files (*.cmd;*.exe)\0*.cmd;*.exe\0All Files (*.*)\0*.*\0",
        )
    }

    fn pick_file(title: &str, filter_text: &str) -> Result<Option<String>, DialogError> {
        let mut file_buffer = [0u16; MAX_PATH];
        let title = to_wide(title);
        let filter = to_wide(filter_text);
        let mut open_file_name = OpenFileNameW {
            l_struct_size: std::mem::size_of::<OpenFileNameW>() as u32,
            hwnd_owner: ptr::null_mut(),
            h_instance: ptr::null_mut(),
            lpstr_filter: filter.as_ptr(),
            lpstr_custom_filter: ptr::null_mut(),
            n_max_cust_filter: 0,
            n_filter_index: 1,
            lpstr_file: file_buffer.as_mut_ptr(),
            n_max_file: MAX_PATH as u32,
            lpstr_file_title: ptr::null_mut(),
            n_max_file_title: 0,
            lpstr_initial_dir: ptr::null(),
            lpstr_title: title.as_ptr(),
            flags: OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST,
            n_file_offset: 0,
            n_file_extension: 0,
            lpstr_def_ext: ptr::null(),
            l_cust_data: 0,
            lpfn_hook: ptr::null_mut(),
            lp_template_name: ptr::null(),
            pv_reserved: ptr::null_mut(),
            dw_reserved: 0,
            flags_ex: 0,
        };

        let result = unsafe { GetOpenFileNameW(&mut open_file_name) };
        if result == 0 {
            return Ok(None);
        }

        let end = file_buffer
            .iter()
            .position(|character| *character == 0)
            .unwrap_or(file_buffer.len());
        let selected = String::from_utf16_lossy(&file_buffer[..end]);

        if selected.trim().is_empty() {
            return Ok(None);
        }

        Ok(Some(PathBuf::from(selected).to_string_lossy().to_string()))
    }

    fn to_wide(value: &str) -> Vec<u16> {
        value.encode_utf16().chain(std::iter::once(0)).collect()
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    use std::{error::Error, fmt};

    #[derive(Debug)]
    pub struct DialogError;

    impl fmt::Display for DialogError {
        fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
            write!(formatter, "Folder selection is only available on Windows.")
        }
    }

    impl Error for DialogError {}

    pub fn pick_folder(_title: &str) -> Result<Option<String>, DialogError> {
        Err(DialogError)
    }

    pub fn pick_zip_file(_title: &str) -> Result<Option<String>, DialogError> {
        Err(DialogError)
    }

    pub fn pick_any_file(_title: &str) -> Result<Option<String>, DialogError> {
        Err(DialogError)
    }
}

pub use platform::{pick_any_file, pick_folder, pick_zip_file};
