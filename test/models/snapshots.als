module snapshots
sig File {}
value sig Snapshot { files: set File }
var sig currentFiles in File {}
var sig savedSnapshots in Snapshot {}
fact { no currentFiles and no savedSnapshots and always (addFile or saveSnapshot or noChange) }
pred addFile { some f: File - currentFiles | currentFiles' = currentFiles + f and savedSnapshots' = savedSnapshots }
pred saveSnapshot { savedSnapshots' = savedSnapshots + Snapshot[currentFiles] and currentFiles' = currentFiles }
pred noChange { currentFiles' = currentFiles and savedSnapshots' = savedSnapshots }
pred allFilesAreSaved { Snapshot[File] in savedSnapshots }
assert atMostOneSnapshot { always lone savedSnapshots }
check atMostOneSnapshot for 2
check atMostOneSnapshot for 2 but 1 Snapshot
