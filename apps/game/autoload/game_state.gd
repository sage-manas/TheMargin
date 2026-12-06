extends Node
## The player's progress as one save document (SAVE_SCHEMA.md). Gameplay
## changes mark state dirty; this coalesces them into a single write per frame,
## then mirrors the save to the web host for cloud sync.

## Returns the live page snapshot: {page_id, page_state, player_position, carrying, abilities}.
## Set by the running page so saves capture the world without GameState
## knowing how pages are built.
var snapshot_provider: Callable

var save: Dictionary = {}
var playing := false
## Sandbox pages (Phase 3 mechanic test beds) are played without saving.
var sandbox := false
var _dirty := false
var _playtime := 0.0
## Why progress isn't being saved, as told to the player (GAME_ERROR); "" while
## saves work. Told once until saving works again.
var unsaved_notice := ""

const NEWER_SAVE_NOTICE := "This browser has progress from a newer version of The Margin, so this page won't save over it. Reload to get the newest version."
const SAVE_FAILED_NOTICE := "Your progress couldn't be saved in this browser, so it will be lost when you close the page. Check that this site is allowed to store data."


func _ready() -> void:
	save = SaveManager.empty_save()
	EventBus.state_dirty.connect(request_commit)


func _process(delta: float) -> void:
	if playing and not get_tree().paused:
		_playtime += delta
		if _playtime >= 1.0:
			save["playtimeSec"] = int(save.get("playtimeSec", 0)) + int(_playtime)
			_playtime = fmod(_playtime, 1.0)


func new_game() -> void:
	save = SaveManager.empty_save()


func use_save(d: Dictionary) -> void:
	save = d


func current_page() -> String:
	return save["progress"]["page"]


func set_current_page(page_id: String) -> void:
	save["progress"]["page"] = page_id
	# Story pages are "chNN_pNN": the chapter is the page's prefix.
	if page_id.begins_with("ch") and page_id.length() >= 4:
		save["progress"]["chapter"] = page_id.substr(0, 4)
	# Words belong to the page they were found on; a carried word stays behind.
	save["player"] = {"position": null, "carrying": null}


func complete_page(page_id: String) -> void:
	var done: Array = save["progress"]["completedPages"]
	if not done.has(page_id):
		done.append(page_id)


## Records a finished chapter. Cloud conflict resolution weighs chapters
## above pages (SAVE_SCHEMA §5), so this must land before the end card.
func complete_chapter(chapter_id: String) -> void:
	var done: Array = save["progress"]["completedChapters"]
	if not done.has(chapter_id):
		done.append(chapter_id)


func page_state(page_id: String) -> Dictionary:
	return save["pages"].get(page_id, {})


func clear_page_state(page_id: String) -> void:
	save["pages"].erase(page_id)
	save["player"] = {"position": null, "carrying": null}


func request_commit() -> void:
	if _dirty:
		return
	_dirty = true
	_commit.call_deferred()


func commit_now() -> void:
	_dirty = true
	_commit()


func _commit() -> void:
	if not _dirty:
		return
	_dirty = false
	if sandbox:
		return
	if snapshot_provider.is_valid():
		var snap: Dictionary = snapshot_provider.call()
		if not snap.is_empty():
			save["pages"][snap["page_id"]] = snap["page_state"]
			save["player"] = {"position": snap["player_position"], "carrying": snap["carrying"]}
			var found: Array = save["progress"]["abilities"]
			for a: String in snap.get("abilities", []):
				if not found.has(a):
					found.append(a)
	if SaveManager.write(save):
		unsaved_notice = ""
		WebBridge.send("SAVE_UPDATED", {"save": save})
	elif unsaved_notice == "":
		unsaved_notice = NEWER_SAVE_NOTICE if SaveManager.read_only else SAVE_FAILED_NOTICE
		WebBridge.send("GAME_ERROR", {"message": unsaved_notice})
