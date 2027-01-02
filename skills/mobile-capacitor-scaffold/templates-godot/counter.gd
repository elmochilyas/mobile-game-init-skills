extends Control

var count: int = 0
var run_marker: String = ""

@onready var counter_label: Label = $CounterLabel
@onready var tap_button: Button = $TapButton


func _ready() -> void:
	run_marker = str(Time.get_unix_time_from_system())
	counter_label.text = "Counter: %d" % count
	tap_button.pressed.connect(_on_tap)
	print("GODOT_MCP_PROOF_READY marker=", run_marker, " count=", count)


func _on_tap() -> void:
	count += 1
	counter_label.text = "Counter: %d" % count
	print("GODOT_MCP_PROOF_TAP marker=", run_marker, " count=", count)
