package api

import (
	"net/http"

	"repwise/internal/store"
)

type exerciseInput struct {
	store.Exercise
	Nested *store.Exercise `json:"exercise"`
}

func (input exerciseInput) fields() store.Exercise {
	if input.Nested != nil {
		return *input.Nested
	}
	return input.Exercise
}

func (a apiHandler) exercises(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.store.Snapshot().Exercises)
}

func (a apiHandler) createExercise(w http.ResponseWriter, r *http.Request) {
	var input exerciseInput
	if !readJSON(w, r, &input) {
		return
	}
	created, err := a.store.AddExercise(input.fields())
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (a apiHandler) updateExercise(w http.ResponseWriter, r *http.Request) {
	var input exerciseInput
	if !readJSON(w, r, &input) {
		return
	}
	updated, err := a.store.UpdateExercise(r.PathValue("id"), input.fields())
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (a apiHandler) archiveExercise(w http.ResponseWriter, r *http.Request) {
	if _, err := a.store.ArchiveExercise(r.PathValue("id")); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a apiHandler) restoreExercise(w http.ResponseWriter, r *http.Request) {
	exercise, err := a.store.RestoreExercise(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, exercise)
}
