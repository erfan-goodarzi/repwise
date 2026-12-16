package store

// Data is the whole contents of data.json.
type Data struct {
	Exercises []Exercise `json:"exercises"`
	Sessions  []Session  `json:"sessions"`
	Groups    []Group    `json:"groups,omitempty"`
}

// Group is a reusable list of exercises to add together in Log.
type Group struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	ExerciseIDs []string `json:"exerciseIds"`
}

// Exercise is something you can log, with optional defaults used when it has
// never been logged before. Archived exercises are hidden from the exercise
// picker but stay here so old workouts can still show their names.
type Exercise struct {
	ID            string   `json:"id"`
	Name          string   `json:"name"`
	DefaultSets   int      `json:"defaultSets"`
	DefaultReps   int      `json:"defaultReps"`
	DefaultWeight *float64 `json:"defaultWeight"`
	Archived      bool     `json:"archived,omitempty"`
}

// Session is one day's workout. There is at most one session per date.
type Session struct {
	ID              string           `json:"id"`
	Date            string           `json:"date"` // YYYY-MM-DD
	LoggedExercises []LoggedExercise `json:"loggedExercises"`
}

type LoggedExercise struct {
	ExerciseID string `json:"exerciseId"`
	Sets       []Set  `json:"sets"`
}

// Set is one set. Weight is a pointer so "no weight" (bodyweight) is different
// from a weight of zero. A nil pointer is written as null in JSON.
type Set struct {
	Reps   int      `json:"reps"`
	Weight *float64 `json:"weight"`
}
