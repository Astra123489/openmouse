fn main() {
    match unihub_engine::hid::inventory() {
        Ok(devices) => println!("{devices:#?}"),
        Err(error) => {
            eprintln!("{error:#}");
            std::process::exit(1);
        }
    }
}
