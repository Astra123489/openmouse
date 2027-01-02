export const SCRIPT_TEMPLATE = `"""Kestrel Python script.

pyautogui, PIL, pyperclip and the Kestrel helper module are bundled.
Move the pointer to the top-left corner to trigger PyAutoGUI's FAILSAFE.
"""

import time

# import pyautogui
# import unihub

time.sleep(0.4)
print("Hello from Kestrel!")
`;

export function scriptLineCount(code: string): number {
  return code.length === 0 ? 0 : code.split("\n").length;
}

export function scriptFunctionCount(code: string): number {
  return (code.match(/^\s*def\s+\w+/gm) ?? []).length;
}
