# PipURL

PipURL is a URL shortener with a React and Vite client under `client/` and an Express and MongoDB API under `server/`. Users can submit an HTTP or HTTPS destination, receive a short link, and copy it to share.

## Architecture

The server keeps HTTP handling, business rules, and database access in separate modules:

```mermaid
flowchart LR
    Client[Browser or API client] --> App[Express app and middleware]
    App -->|POST /api/create/| CreateRoute[Create route]
    CreateRoute --> CreateController[Create controller]
    CreateController --> CreateService[Creation service]
    CreateService --> IdHelper[Short-code helper]
    CreateService --> DAO[Short URL DAO]
    App -->|GET /:id| RedirectController[Redirect controller]
    RedirectController --> DAO
    DAO --> Model[Mongoose model]
    Model --> Mongo[(MongoDB)]
    CreateController -->|201 with short link| Client
    RedirectController -->|Redirect to full_url| Client
    CreateController -. rejected promise .-> Wrapper[Async wrapper]
    RedirectController -. rejected promise .-> Wrapper
    Wrapper --> Errors[Central error middleware]
    Errors -->|JSON error response| Client
```

### Module responsibilities

| Module | Responsibility |
| --- | --- |
| `server/app.js` | Loads environment settings, configures Express middleware, mounts routes, and starts the HTTP server and database connection. |
| `server/src/routes/` | Maps HTTP method and path combinations to controller functions. |
| `server/src/controllers/` | Reads request data, calls services or the DAO, and creates HTTP responses. |
| `server/src/service/` | Holds link creation logic, including code generation and optional user association. |
| `server/src/dao/` | Performs MongoDB reads and writes through the model. |
| `server/src/models/` | Defines the MongoDB document schema for a short link. |
| `server/src/config/` | Connects Mongoose to MongoDB. |
| `server/src/utils/` | Contains short-code generation, async route wrapping, and centralized error handling. |

## Client application

The client entry point mounts `App` from `client/src/main.jsx`. The main screen and its interaction logic live in `client/src/App.jsx`:

- The form accepts a destination URL and checks that it uses `http://` or `https://` before submitting.
- While the create request is in progress, the form is disabled and shows a loading state.
- A successful response is displayed as a clickable short link with a button to copy it to the clipboard.
- Validation, server, and clipboard errors are shown in the page so the user can recover.

The client sends `POST /api/create/` to `VITE_API_URL` and uses `http://localhost:8080` when that setting is missing. The create endpoint is expected to return the short URL as plain text on success and may return a JSON object containing an `error` message on failure. For a different API host, set `VITE_API_URL` in the client environment.

Run the client in a separate terminal:

```sh
cd client
npm install
npm run dev
```

## Request flows

### Create a short link

1. Send a `POST` request to `/api/create/` with a JSON body containing `url`.
2. The route calls `createShortUrl` in the controller.
3. The controller calls `createShortUrlWithoutUser` in the service.
4. The service generates a seven-character Nano ID and asks the DAO to save the destination and code.
5. The DAO creates a Mongoose document. MongoDB stores it with a click count of zero.
6. The controller returns status `201` and the short link as plain text. The link is formed from `APP_URL` followed by the generated code.

Example request:

```http
POST /api/create/
Content-Type: application/json

{"url":"https://example.com/page"}
```

### Redirect through a short link

1. A browser requests `GET /:id`, where `:id` is the generated code.
2. The controller asks the DAO to find that code.
3. The DAO finds the matching document and increments its click count.
4. The controller redirects the browser to the saved `full_url`.

## Run the server

Use Node.js with npm, then install dependencies and start the development server:

```sh
cd server
npm install
npm run dev
```

The server listens on port `8080`. Create `server/.env` with the settings below:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/pipurl
APP_URL=http://localhost:8080/
```

`MONGO_URI` is used by Mongoose. `APP_URL` is the public base URL prepended to each generated code; include a trailing slash.

## Data model

Each short-link document has:

- `full_url`: the destination URL.
- `short_url`: the unique short code.
- `clicks`: the redirect count, starting at zero.
- `user`: an optional reference for links associated with a user.

## Current scope

The current API creates anonymous links and redirects by code. The client provides the link creation interface. A service function for associating links with a user exists, but there is no user model or authentication flow yet.

The service and DAO currently reference `BadRequestError` and `ConflictError` without importing them from the error utility. The missing-URL and duplicate-code error paths therefore need those imports before they can return the intended application error responses.
