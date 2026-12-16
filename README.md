# Repwise

Repwise is a local workout tracker for logging sets, reps, and weight and seeing how your training changes over time. It runs on a small Go server and keeps your workout log in a JSON file on your machine. The app works offline and supports English and Persian.

![Repwise Progress screen showing interactive charts with sample workouts](docs/images/repwise-progress.png)

## Quick start

Install Go 1.22 or newer, then run this from the repository root. [Download Go](https://go.dev/dl/)

```sh
go run ./cmd/repwise
```

Open [Repwise](http://127.0.0.1:8080). Press `Ctrl+C` in the terminal to stop the server.

On the first run, Repwise creates `data.json` with seven sample exercises and two sample workouts. You can try Log, History, and Charts right away.

## Try a separate demo log

Use `-data` to choose a different file.

```sh
go run ./cmd/repwise -data ./my-log.json
```

If that file is missing, Repwise generates the same starter exercise library and sample workouts from [seed.go](internal/store/seed.go). The two logs are independent. Both `data.json` and `my-log.json` are ignored by Git.

## Using Repwise

- **Log** records a workout for the selected date and saves edits automatically. Add an exercise or a whole workout group from the picker. Added exercises use sets from your last workout or their library defaults. Enter weight in kilograms or leave it blank for bodyweight. Each set supports up to 200 reps and 500 kg.
- **Progress** gives one overall trend and an exercise-by-exercise breakdown. Compare the last 30 days with the previous 30 days, or compare the last two times you trained each exercise. Charts show reps, best sets, weight, and weekly consistency and can be filtered by exercise and date range.
- **History** lets you browse previous workouts by exercise and date range and open any workout in Log.
- **Exercises** manages your exercise library and reusable workout groups. Create a named group such as Push day and select the exercises you want to add together from Log. Archiving an exercise hides it from the Log picker and preserves its workout history.

The calendar uses Solar Hijri dates in Persian and Gregorian dates in English.

## More screenshots

### Log

![Log showing a sample workout with rep and weight controls beside the exercise picker](docs/images/repwise-log.png)


### Exercises

![Exercise library and the form for setting up a new exercise](docs/images/repwise-exercises.png)

## Data and backups

Repwise reads `data.json` from the directory where you launch it, unless you supply a `-data` path. Back up your workouts by copying the active JSON file. To change the starter data for future logs, edit [seed.go](internal/store/seed.go) and start Repwise with a new data path.

## Build and test

Run these commands from the repository root.

```sh
go test ./...
go build -o repwise ./cmd/repwise
./repwise
```

The server reads its frontend assets from `./web` by default. Use `-web` to point to another asset directory or `-addr 127.0.0.1:8081` to use another local port.

| Path | Purpose |
| --- | --- |
| `cmd/repwise/` | Server startup and command-line flags |
| `internal/api/` | HTTP routes, JSON handlers, and API tests |
| `internal/store/` | Workout models, validation, starter data, and JSON persistence |
| `web/` | HTML, CSS, JavaScript, translations, fonts, and Chart.js |
