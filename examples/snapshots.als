// Files are added, and snapshots of the current files are saved.
// docs/checks.md explains the value sig of this model.

sig File {}
value sig Snapshot { files: set File }

var sig currentFiles in File {}
var sig savedSnapshots in Snapshot {}

pred initialState { no currentFiles and no savedSnapshots }
pred addFile {
  some f: File - currentFiles | currentFiles' = currentFiles + f
  savedSnapshots' = savedSnapshots
}
pred saveSnapshot {
  savedSnapshots' = savedSnapshots + Snapshot[currentFiles]
  currentFiles' = currentFiles
}
pred noChange { currentFiles' = currentFiles and savedSnapshots' = savedSnapshots }
fact { initialState and always (addFile or saveSnapshot or noChange) }

pred allFilesAreSaved { Snapshot[File] in savedSnapshots }

run SaveAllFiles { eventually allFilesAreSaved } for exactly 3 File
check SnapshotsHaveDifferentFiles { all disj a, b: Snapshot | a.files != b.files } for exactly 3 File
check SavedFilesAreCurrentFiles { always savedSnapshots.files in currentFiles } for exactly 3 File
check AtMostOneSnapshotIsSaved { always lone savedSnapshots } for exactly 3 File
// With one snapshot in the scope, this check misses the counterexample, and Alloy gives a warning.
check AtMostOneSnapshotInSmallScope { always lone savedSnapshots } for exactly 3 File, 1 Snapshot
