\# JiranAI — System Architecture



\## Frontend

Next.js, React, TypeScript and Tailwind CSS.



\## Backend

Next.js server-side API routes.



\## AI Provider

ILMU API for summarisation, translation

and information extraction.



\## Database

Supabase for announcements, user preferences

and reminders.



\## Deployment

Vercel.



\## Data Flow

1\. User submits an announcement.

2\. Frontend sends it to the backend.

3\. Backend sends a request to ILMU.

4\. ILMU returns structured information.

5\. Backend validates the response.

6\. Results are displayed to the user.

7\. Approved information can be saved to the database.



\## Security

\- Keep API keys on the server.

\- Store secrets in environment variables.

\- Validate user input.

\- Restrict database access.

\- Avoid storing unnecessary personal information.





