use anyhow::{Result, bail};

pub const SHORT_REPORT_ID: u8 = 0x10;
pub const LONG_REPORT_ID: u8 = 0x11;
pub const DEVICE_INDEX: u8 = 0xff;
const SWID: u8 = 0x0b;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Parsed {
    Response {
        report_id: u8,
        device_index: u8,
        feature_index: u8,
        function: u8,
        swid: u8,
        data: Vec<u8>,
    },
    Notification {
        report_id: u8,
        device_index: u8,
        feature_index: u8,
        function: u8,
        data: Vec<u8>,
    },
    Error {
        report_id: u8,
        device_index: u8,
        feature_index: u8,
        function_swid: u8,
        code: u8,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Incoming {
    pub parsed: Parsed,
    pub raw: Vec<u8>,
}

pub fn build_long(feature_index: u8, function: u8, params: &[u8]) -> Result<[u8; 20]> {
    if params.len() > 16 {
        bail!(
            "HID++ long request has {} parameter bytes (max 16)",
            params.len()
        );
    }
    let mut frame = [0u8; 20];
    frame[0] = LONG_REPORT_ID;
    frame[1] = DEVICE_INDEX;
    frame[2] = feature_index;
    frame[3] = (function << 4) | SWID;
    frame[4..4 + params.len()].copy_from_slice(params);
    Ok(frame)
}

pub fn parse(raw: &[u8]) -> Option<Incoming> {
    if raw.len() < 4 || raw[1] != DEVICE_INDEX {
        return None;
    }
    let report_id = raw[0];
    if report_id != SHORT_REPORT_ID && report_id != LONG_REPORT_ID {
        return None;
    }

    let parsed = if raw[2] == 0xff {
        if raw.len() < 6 {
            return None;
        }
        Parsed::Error {
            report_id,
            device_index: raw[1],
            feature_index: raw[3],
            function_swid: raw[4],
            code: raw[5],
        }
    } else {
        let feature_index = raw[2];
        let function_swid = raw[3];
        let function = function_swid >> 4;
        let swid = function_swid & 0x0f;
        let data = raw[4..].to_vec();
        if swid == 0 {
            Parsed::Notification {
                report_id,
                device_index: raw[1],
                feature_index,
                function,
                data,
            }
        } else {
            Parsed::Response {
                report_id,
                device_index: raw[1],
                feature_index,
                function,
                swid,
                data,
            }
        }
    };
    Some(Incoming {
        parsed,
        raw: raw.to_vec(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_long_frames() {
        let frame = build_long(0x00, 0x00, &[0x00, 0x05]).unwrap();
        assert_eq!(&frame[..6], &[0x11, 0xff, 0x00, 0x0b, 0x00, 0x05]);
        assert_eq!(frame.len(), 20);
        assert!(build_long(0, 0, &[0; 17]).is_err());
    }

    #[test]
    fn parses_root_response() {
        let raw = [
            0x11, 0xff, 0x00, 0x0b, 0x04, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ];
        let parsed = parse(&raw).unwrap();
        match parsed.parsed {
            Parsed::Response {
                feature_index,
                function,
                swid,
                data,
                ..
            } => {
                assert_eq!(feature_index, 0);
                assert_eq!(function, 0);
                assert_eq!(swid, 0x0b);
                assert_eq!(data[0], 4);
            }
            other => panic!("unexpected parse: {other:?}"),
        }
    }

    #[test]
    fn parses_spy_notification() {
        let raw = [
            0x11, 0xff, 0x0d, 0x00, 0x00, 0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ];
        let parsed = parse(&raw).unwrap();
        match parsed.parsed {
            Parsed::Notification {
                feature_index,
                function,
                data,
                ..
            } => {
                assert_eq!(feature_index, 13);
                assert_eq!(function, 0);
                assert_eq!(u16::from_be_bytes([data[0], data[1]]), 0x0020);
            }
            other => panic!("unexpected parse: {other:?}"),
        }
    }

    #[test]
    fn parses_errors() {
        let raw = [0x11, 0xff, 0xff, 0x0a, 0x2b, 0x09, 0, 0, 0, 0];
        let parsed = parse(&raw).unwrap();
        assert_eq!(
            parsed.parsed,
            Parsed::Error {
                report_id: 0x11,
                device_index: 0xff,
                feature_index: 0x0a,
                function_swid: 0x2b,
                code: 0x09,
            }
        );
    }
}
