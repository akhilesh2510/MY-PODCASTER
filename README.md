# Briefly

A YouTube summarization workspace built with React, TypeScript, Vite, Tailwind CSS, FastAPI, and LangChain.

## Start locally

Use Node.js 20.19+ or 22.12+ and Python 3.11+. From the project folder, install the dependencies once.

```bash
npm install
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Then start both the interface and the API.

```bash
npm run dev
```

Open http://127.0.0.1:5173. Keep the terminal running while using the app. Opening the HTML file directly will not start the API.

## Connect your model

Select **Connect model** in the top bar. Enter your model name and API key, then save. The interface supports OpenAI and OpenAI-compatible chat endpoints. For another compatible provider, enter its base URL as well.

Settings saved in the interface persist in the project’s `.env` file. You can also edit that file directly and set `OPENAI_API_KEY`, `LLM_MODEL`, and optionally `OPENAI_BASE_URL`. Restart the server after editing the file directly.

## Generate a brief

Paste a YouTube URL, choose Balanced, Detailed, or Concise, and select **Generate**. The app retrieves captions, summarizes sections with LangChain, and combines the notes in stages. Long videos can take several minutes and incur model usage costs. The progress panel shows the current stage.

The app prefers English captions and otherwise uses the first available track. If captions are unavailable or YouTube blocks retrieval, expand **Paste transcript** and supply the text. Audio transcription is outside the scope of this app. The transcript limit is 2 million characters.

Completed briefs are saved in the browser's local storage, up to 20. Open a brief to copy it or download Markdown. The example brief is illustrative and requires no model connection. Jobs are held in server memory and are lost on restart.

## Watch and chat

Paste a valid YouTube URL to load the embedded player, or open a saved brief to watch its video. The summary screen includes an inline assistant for follow-up questions.

Use **Expand summary** to replace the brief with a fuller version. You can restore the original summary from the brief toolbar. **Quiz me** asks one question at a time and gives feedback on your answers. Select a timestamp in an answer to jump the player to that point.

If captions cannot be retrieved, chat can use the saved brief and shows that source in the panel. You can also paste a transcript in the workspace. Chat and quiz responses use the connected model and incur its normal usage costs.

## Production build

```bash
npm run build
npm start
```

Open http://127.0.0.1:8000. The launcher uses the Python environment in `.venv`. On Windows, create the environment with `py -m venv .venv` and install requirements using `.venv\\Scripts\\python.exe -m pip install -r requirements.txt`.

## Project layout

- `frontend/src/` contains the React interface and Tailwind styles.
- `frontend/vite.config.ts` configures the development server and API proxy.
- `app/main.py` handles captions, background jobs, model settings, and LangChain calls.
- `scripts/` starts the backend and frontend together.

This is a local single-user workspace. Keep the server on its default loopback address. Keep `.env` out of version control.

## Deploy on Render

The included `Dockerfile` builds the React frontend and runs it with the FastAPI API in one web service. `render.yaml` describes the service for Render Blueprints.

1. Push the project to a GitHub repository. Do not commit `.env`.
2. In Render, create a **Blueprint** and connect the repository.
3. Enter `OPENAI_API_KEY` when prompted. Change `LLM_MODEL` if needed, and add `OPENAI_BASE_URL` if using another compatible provider.
4. Review the service plan and deploy. Open the service URL Render provides.

The app currently assumes a single user. A public deployment can allow visitors to initiate model requests at your expense. Consider who should have access before publishing. Jobs are held in memory and reset on restart. Browser history stays in each browser.

### Caption retrieval in production

For hosted deployments, create a key in the [Supadata dashboard](https://dash.supadata.ai/) and add `SUPADATA_API_KEY` under your Render web service's **Environment** settings. Save and redeploy. Keep `OPENAI_API_KEY` configured separately for summaries. For local use, put the same variable in the project’s `.env` and restart the server. Never commit the key.

When configured, Briefly requests existing timestamped captions from Supadata using `mode=native` and polls long-video jobs for up to 20 minutes. This avoids automatically ordering AI transcription. Videos without available captions can still use the pasted-transcript fallback. Without the key, Briefly uses the local YouTube caption library.

YouTube may refuse requests from cloud hosts, and some videos have no accessible captions. Briefly reports these cases separately and opens the transcript field when retrieval fails. Paste a transcript you have permission to use to generate a brief without caption retrieval.

For server diagnostics, check the Render service logs for `Caption retrieval blocked`, `Caption service request failed`, or `Unexpected caption retrieval failure`. The exception class identifies the category. The OpenAI key is used for summarization and does not provide YouTube captions. The official YouTube captions download API requires permission to edit the video's captions.
