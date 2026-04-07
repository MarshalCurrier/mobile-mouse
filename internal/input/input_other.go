//go:build !windows

package input

import "log"

func MouseMove(dx, dy float64)                          { log.Println("input: not implemented on this platform") }
func MouseClick(button string)                           { log.Println("input: not implemented on this platform") }
func MouseDoubleClick(button string)                     { log.Println("input: not implemented on this platform") }
func MouseDown(button string)                            { log.Println("input: not implemented on this platform") }
func MouseUp(button string)                              { log.Println("input: not implemented on this platform") }
func MouseScroll(dx, dy float64)                         { log.Println("input: not implemented on this platform") }
func KeyType(text string)                                { log.Println("input: not implemented on this platform") }
func KeyCombo(key string, modifiers []string)             { log.Println("input: not implemented on this platform") }
func MediaControl(action string)                         { log.Println("input: not implemented on this platform") } // shuffle, repeat handled here too
func GesturePinch(scale, centerX, centerY float64)       { log.Println("input: not implemented on this platform") }
func GestureSwipe(fingers int, direction string)          { log.Println("input: not implemented on this platform") }
func PowerControl(action string)                          { log.Println("input: not implemented on this platform") }
func GetScreenSize() (int, int)                          { return 1920, 1080 }
