package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"repwise/internal/store"
)

const testWebDir = "../../web"

func TestRoutesServeAppAssets(t *testing.T) {
	workouts, err := store.New(filepath.Join(t.TempDir(), "log.json"))
	if err != nil {
		t.Fatal(err)
	}
	handler := NewHandler(workouts, testWebDir)
	for _, asset := range []struct{ path, mime, body string }{
		{"/", "text/html", `<script type="module" src="app.js">`},
		{"/app.js", "javascript", "createRouter"},
		{"/styles.css", "text/css", "css/base.css"},
		{"/css/base.css", "text/css", "@font-face"},
		{"/fonts/Vazirmatn-400.ttf", "font/", ""},
		{"/icons.svg", "image/svg+xml", "icon-log"},
		{"/js/messages/en.json", "application/json", "Progress"},
		{"/js/messages/fa.json", "application/json", "پیشرفت"},
		{"/vendor/chart.umd.min.js", "javascript", "Chart.js"},
	} {
		t.Run(asset.path, func(t *testing.T) {
			response := request(t, handler, "GET", asset.path, "", http.StatusOK)
			if mime := response.Header().Get("Content-Type"); !strings.Contains(mime, asset.mime) {
				t.Errorf("Content-Type = %q, want %q", mime, asset.mime)
			}
			if !strings.Contains(response.Body.String(), asset.body) {
				t.Errorf("missing content %q", asset.body)
			}
		})
	}
	request(t, handler, "GET", "/missing.js", "", http.StatusNotFound)
}

func TestWorkoutAndExercisePersistence(t *testing.T) {
	path := filepath.Join(t.TempDir(), "log.json")
	workouts, err := store.New(path)
	if err != nil {
		t.Fatal(err)
	}
	handler := NewHandler(workouts, testWebDir)
	creation := request(t, handler, "POST", "/api/exercises",
		`{"name":"Test press","defaultSets":2,"defaultReps":8,"defaultWeight":5}`, http.StatusCreated)
	var exercise store.Exercise
	if err := json.Unmarshal(creation.Body.Bytes(), &exercise); err != nil || exercise.ID == "" {
		t.Fatalf("invalid created exercise: %s (%v)", creation.Body, err)
	}

	exercisePath := "/api/exercises/" + exercise.ID
	request(t, handler, "PUT", exercisePath,
		`{"id":"ignored","exercise":{"name":"Updated press","defaultSets":3,"defaultReps":9}}`, http.StatusOK)
	const sessionPath = "/api/sessions/2024-02-29"
	request(t, handler, "PUT", sessionPath,
		`{"loggedExercises":[{"exerciseId":"missing","sets":[{"reps":9}]}]}`, http.StatusBadRequest)
	workout := `{"loggedExercises":[{"exerciseId":"` + exercise.ID + `","sets":[{"reps":9,"weight":5}]}]}`
	request(t, handler, "PUT", sessionPath, workout, http.StatusOK)
	request(t, handler, "DELETE", exercisePath, "", http.StatusNoContent)
	request(t, handler, "PUT", sessionPath, workout, http.StatusOK)

	reloaded, err := store.New(path)
	if err != nil {
		t.Fatal(err)
	}
	handler = NewHandler(reloaded, testWebDir)
	data := request(t, handler, "GET", "/api/data", "", http.StatusOK).Body.String()
	for _, value := range []string{`"name":"Updated press"`, `"archived":true`, `"date":"2024-02-29"`, `"reps":9`} {
		if !strings.Contains(data, value) {
			t.Errorf("snapshot missing %s", value)
		}
	}
	request(t, handler, "POST", exercisePath+"/restore", "", http.StatusOK)
	request(t, handler, "DELETE", sessionPath, "", http.StatusNoContent)
	data = request(t, handler, "GET", "/api/data", "", http.StatusOK).Body.String()
	if strings.Contains(data, `"date":"2024-02-29"`) || strings.Contains(data, `"archived":true`) {
		t.Fatal("session deletion or exercise restore did not take effect")
	}
}

func TestWorkoutInputLimits(t *testing.T) {
	workouts, err := store.New(filepath.Join(t.TempDir(), "log.json"))
	if err != nil {
		t.Fatal(err)
	}
	handler := NewHandler(workouts, testWebDir)
	const exercisesPath = "/api/exercises"
	request(t, handler, "POST", exercisesPath,
		`{"name":"Press","defaultSets":1,"defaultReps":201,"defaultWeight":5}`, http.StatusBadRequest)
	request(t, handler, "POST", exercisesPath,
		`{"name":"Press","defaultSets":1,"defaultReps":10,"defaultWeight":500.1}`, http.StatusBadRequest)
	created := request(t, handler, "POST", exercisesPath,
		`{"name":"Press","defaultSets":1,"defaultReps":200,"defaultWeight":500}`, http.StatusCreated)
	var exercise store.Exercise
	if err := json.Unmarshal(created.Body.Bytes(), &exercise); err != nil {
		t.Fatal(err)
	}
	request(t, handler, "PUT", exercisesPath+"/"+exercise.ID,
		`{"name":"Press","defaultSets":1,"defaultReps":10,"defaultWeight":501}`, http.StatusBadRequest)

	const sessionPath = "/api/sessions/2024-02-29"
	body := `{"loggedExercises":[{"exerciseId":"` + exercise.ID + `","sets":[`
	request(t, handler, "PUT", sessionPath, body+`{"reps":200,"weight":500}]}]}`, http.StatusOK)
	request(t, handler, "PUT", sessionPath, body+`{"reps":201,"weight":500}]}]}`, http.StatusBadRequest)
	request(t, handler, "PUT", sessionPath, body+`{"reps":200,"weight":500.1}]}]}`, http.StatusBadRequest)
	request(t, handler, "PUT", sessionPath, body+`{"reps":1,"weight":null}]}]}`, http.StatusOK)
}

func request(t *testing.T, handler http.Handler, method, path, body string, status int) *httptest.ResponseRecorder {
	t.Helper()
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(method, path, strings.NewReader(body)))
	if response.Code != status {
		t.Fatalf("%s %s returned %d, want %d: %s", method, path, response.Code, status, response.Body)
	}
	return response
}
