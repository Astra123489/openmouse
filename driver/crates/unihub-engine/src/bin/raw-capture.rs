use std::time::Duration;

fn main() {
    let seconds = std::env::args()
        .nth(1)
        .and_then(|value| value.parse::<u64>().ok())
        .unwrap_or(5);
    match unihub_engine::raw_capture::capture(Duration::from_secs(seconds.clamp(1, 15))) {
        Ok(outcome) => println!("{outcome:#?}"),
        Err(error) => {
            eprintln!("capture failed: {error:#}");
            std::process::exit(1);
        }
    }
}
