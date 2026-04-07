//go:build windows

package input

import (
	"log"
	"os/exec"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32            = windows.NewLazySystemDLL("user32.dll")
	procGetCursorPos  = user32.NewProc("GetCursorPos")
	procSetCursorPos  = user32.NewProc("SetCursorPos")
	procLockWorkStation = user32.NewProc("LockWorkStation")
	procSendInput     = user32.NewProc("SendInput")
	procGetSystemMetrics = user32.NewProc("GetSystemMetrics")
)

// INPUT type constants
const (
	inputMouse    = 0
	inputKeyboard = 1
)

// Mouse event flags
const (
	mouseEventFLeftDown   = 0x0002
	mouseEventFLeftUp     = 0x0004
	mouseEventFRightDown  = 0x0008
	mouseEventFRightUp    = 0x0010
	mouseEventFMiddleDown = 0x0020
	mouseEventFMiddleUp   = 0x0040
	mouseEventFWheel      = 0x0800
	mouseEventFHWheel     = 0x1000
)

// Keyboard event flags
const (
	keyEventFKeyUp   = 0x0002
	keyEventFUnicode = 0x0004
)

const wheelDelta = 120

// Virtual key codes
const (
	vkBack    = 0x08
	vkTab     = 0x09
	vkReturn  = 0x0D
	vkShift   = 0x10
	vkControl = 0x11
	vkMenu    = 0x12 // Alt
	vkEscape  = 0x1B
	vkSpace   = 0x20
	vkEnd     = 0x23
	vkHome    = 0x24
	vkLeft    = 0x25
	vkUp      = 0x26
	vkRight   = 0x27
	vkDown    = 0x28
	vkDelete  = 0x2E
	vkLWin    = 0x5B

	vkF1  = 0x70
	vkF2  = 0x71
	vkF3  = 0x72
	vkF4  = 0x73
	vkF5  = 0x74
	vkF6  = 0x75
	vkF7  = 0x76
	vkF8  = 0x77
	vkF9  = 0x78
	vkF10 = 0x79
	vkF11 = 0x7A
	vkF12 = 0x7B

	vkVolumeMute      = 0xAD
	vkVolumeDown      = 0xAE
	vkVolumeUp        = 0xAF
	vkMediaNextTrack  = 0xB0
	vkMediaPrevTrack  = 0xB1
	vkMediaPlayPause  = 0xB3

	vkPageUp   = 0x21
	vkPageDown = 0x22
)

// Screen metrics
const (
	smCxScreen = 0
	smCyScreen = 1
)

// Windows API structs
type point struct {
	x, y int32
}

type mouseInput struct {
	dx          int32
	dy          int32
	mouseData   uint32
	dwFlags     uint32
	time        uint32
	dwExtraInfo uintptr
}

type keybdInput struct {
	wVk         uint16
	wScan       uint16
	dwFlags     uint32
	time        uint32
	dwExtraInfo uintptr
}

// input represents the Windows INPUT struct with a union field.
// On 64-bit Windows: Type(4) + pad(4) + union(32) = 40 bytes.
type input struct {
	inputType uint32
	_pad      uint32
	data      [4]uint64 // 32 bytes covers the largest union member (MOUSEINPUT)
}

func newMouseInput(flags uint32, dx, dy int32, mouseData uint32) input {
	var inp input
	inp.inputType = inputMouse
	mi := (*mouseInput)(unsafe.Pointer(&inp.data))
	mi.dx = dx
	mi.dy = dy
	mi.mouseData = mouseData
	mi.dwFlags = flags
	return inp
}

func newKeyInput(vk uint16, flags uint32) input {
	var inp input
	inp.inputType = inputKeyboard
	ki := (*keybdInput)(unsafe.Pointer(&inp.data))
	ki.wVk = vk
	ki.dwFlags = flags
	return inp
}

func newUnicodeInput(char rune, flags uint32) input {
	var inp input
	inp.inputType = inputKeyboard
	ki := (*keybdInput)(unsafe.Pointer(&inp.data))
	ki.wScan = uint16(char)
	ki.dwFlags = flags | keyEventFUnicode
	return inp
}

func sendInputs(inputs ...input) {
	if len(inputs) == 0 {
		return
	}
	procSendInput.Call(
		uintptr(len(inputs)),
		uintptr(unsafe.Pointer(&inputs[0])),
		unsafe.Sizeof(inputs[0]),
	)
}

func getCursorPos() (int, int) {
	var pt point
	procGetCursorPos.Call(uintptr(unsafe.Pointer(&pt)))
	return int(pt.x), int(pt.y)
}

func setCursorPos(x, y int) {
	procSetCursorPos.Call(uintptr(x), uintptr(y))
}

func getSystemMetrics(index int) int {
	ret, _, _ := procGetSystemMetrics.Call(uintptr(index))
	return int(ret)
}

func mouseButtonFlags(button string) (down, up uint32) {
	switch button {
	case "right":
		return mouseEventFRightDown, mouseEventFRightUp
	case "middle":
		return mouseEventFMiddleDown, mouseEventFMiddleUp
	default:
		return mouseEventFLeftDown, mouseEventFLeftUp
	}
}

// --- Public API ---

func MouseMove(dx, dy float64) {
	x, y := getCursorPos()
	nx := x + int(dx)
	ny := y + int(dy)

	sx := getSystemMetrics(smCxScreen)
	sy := getSystemMetrics(smCyScreen)
	if nx < 0 {
		nx = 0
	}
	if ny < 0 {
		ny = 0
	}
	if nx >= sx {
		nx = sx - 1
	}
	if ny >= sy {
		ny = sy - 1
	}
	setCursorPos(nx, ny)
}

func MouseClick(button string) {
	down, up := mouseButtonFlags(button)
	sendInputs(
		newMouseInput(down, 0, 0, 0),
		newMouseInput(up, 0, 0, 0),
	)
}

func MouseDoubleClick(button string) {
	down, up := mouseButtonFlags(button)
	sendInputs(
		newMouseInput(down, 0, 0, 0),
		newMouseInput(up, 0, 0, 0),
		newMouseInput(down, 0, 0, 0),
		newMouseInput(up, 0, 0, 0),
	)
}

func MouseDown(button string) {
	down, _ := mouseButtonFlags(button)
	sendInputs(newMouseInput(down, 0, 0, 0))
}

func MouseUp(button string) {
	_, up := mouseButtonFlags(button)
	sendInputs(newMouseInput(up, 0, 0, 0))
}

func MouseScroll(dx, dy float64) {
	if idy := int32(dy); idy != 0 {
		sendInputs(newMouseInput(mouseEventFWheel, 0, 0, uint32(-idy*wheelDelta)))
	}
	if idx := int32(dx); idx != 0 {
		sendInputs(newMouseInput(mouseEventFHWheel, 0, 0, uint32(idx*wheelDelta)))
	}
}

func KeyType(text string) {
	for _, ch := range text {
		sendInputs(
			newUnicodeInput(ch, 0),
			newUnicodeInput(ch, keyEventFKeyUp),
		)
	}
}

func KeyCombo(key string, modifiers []string) {
	inputs := make([]input, 0, len(modifiers)*2+2)

	// Press modifiers
	for _, mod := range modifiers {
		if vk := modifierVK(mod); vk != 0 {
			inputs = append(inputs, newKeyInput(vk, 0))
		}
	}

	// Press + release the key
	if vk := keyToVK(key); vk != 0 {
		inputs = append(inputs, newKeyInput(vk, 0))
		inputs = append(inputs, newKeyInput(vk, keyEventFKeyUp))
	} else if len(key) == 1 {
		ch := rune(key[0])
		inputs = append(inputs, newUnicodeInput(ch, 0))
		inputs = append(inputs, newUnicodeInput(ch, keyEventFKeyUp))
	}

	// Release modifiers in reverse order
	for i := len(modifiers) - 1; i >= 0; i-- {
		if vk := modifierVK(modifiers[i]); vk != 0 {
			inputs = append(inputs, newKeyInput(vk, keyEventFKeyUp))
		}
	}

	sendInputs(inputs...)
}

func MediaControl(action string) {
	// Shuffle/repeat don't have native media keys — send app-level combos
	switch action {
	case "shuffle":
		KeyCombo("s", []string{"ctrl"})
		return
	case "repeat":
		KeyCombo("r", []string{"ctrl"})
		return
	}

	vk := mediaVK(action)
	if vk == 0 {
		log.Printf("unknown media action %q", action)
		return
	}
	sendInputs(
		newKeyInput(vk, 0),
		newKeyInput(vk, keyEventFKeyUp),
	)
}

func GesturePinch(scale, centerX, centerY float64) {
	scrollAmount := int32(3 * wheelDelta)
	if scale < 1 {
		scrollAmount = -scrollAmount
	}
	sendInputs(newKeyInput(vkControl, 0))
	sendInputs(newMouseInput(mouseEventFWheel, 0, 0, uint32(scrollAmount)))
	sendInputs(newKeyInput(vkControl, keyEventFKeyUp))
}

func GestureSwipe(fingers int, direction string) {
	if fingers != 3 {
		return
	}
	switch direction {
	case "up":
		KeyCombo("tab", []string{"meta"})
	case "down":
		KeyCombo("d", []string{"meta"})
	case "left":
		KeyCombo("left", []string{"ctrl", "meta"})
	case "right":
		KeyCombo("right", []string{"ctrl", "meta"})
	}
}

func GetScreenSize() (int, int) {
	return getSystemMetrics(smCxScreen), getSystemMetrics(smCyScreen)
}

// --- Key mapping helpers ---

func modifierVK(mod string) uint16 {
	switch mod {
	case "ctrl":
		return vkControl
	case "alt":
		return vkMenu
	case "shift":
		return vkShift
	case "meta", "cmd":
		return vkLWin
	}
	return 0
}

func keyToVK(key string) uint16 {
	switch key {
	case "Backspace", "backspace":
		return vkBack
	case "Tab", "tab":
		return vkTab
	case "Enter", "enter", "Return":
		return vkReturn
	case "Escape", "escape":
		return vkEscape
	case " ", "Space", "space":
		return vkSpace
	case "Delete", "delete":
		return vkDelete
	case "Home", "home":
		return vkHome
	case "End", "end":
		return vkEnd
	case "PageUp", "pageup":
		return vkPageUp
	case "PageDown", "pagedown":
		return vkPageDown
	case "ArrowLeft", "left":
		return vkLeft
	case "ArrowUp", "up":
		return vkUp
	case "ArrowRight", "right":
		return vkRight
	case "ArrowDown", "down":
		return vkDown
	case "F1":
		return vkF1
	case "F2":
		return vkF2
	case "F3":
		return vkF3
	case "F4":
		return vkF4
	case "F5":
		return vkF5
	case "F6":
		return vkF6
	case "F7":
		return vkF7
	case "F8":
		return vkF8
	case "F9":
		return vkF9
	case "F10":
		return vkF10
	case "F11":
		return vkF11
	case "F12":
		return vkF12
	}
	// Single alphanumeric character
	if len(key) == 1 {
		ch := key[0]
		if ch >= 'a' && ch <= 'z' {
			return uint16(ch - 'a' + 0x41)
		}
		if ch >= 'A' && ch <= 'Z' {
			return uint16(ch)
		}
		if ch >= '0' && ch <= '9' {
			return uint16(ch)
		}
	}
	return 0
}

func mediaVK(action string) uint16 {
	switch action {
	case "play_pause":
		return vkMediaPlayPause
	case "next":
		return vkMediaNextTrack
	case "prev":
		return vkMediaPrevTrack
	case "vol_up":
		return vkVolumeUp
	case "vol_down":
		return vkVolumeDown
	case "mute":
		return vkVolumeMute
	}
	return 0
}

func PowerControl(action string) {
	switch action {
	case "lock":
		procLockWorkStation.Call()
	case "sleep":
		exec.Command("rundll32.exe", "powrprof.dll,SetSuspendState", "0", "1", "0").Run()
	case "shutdown":
		exec.Command("shutdown", "/s", "/t", "5").Run()
	case "restart":
		exec.Command("shutdown", "/r", "/t", "5").Run()
	case "logoff":
		exec.Command("shutdown", "/l").Run()
	default:
		log.Printf("unknown power action %q", action)
	}
}
