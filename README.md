# Aurel Admin

A separate administration site using the existing Aurel backend. The browser never connects directly to MongoDB or Cloudinary.

## Configure access

1. To create the dedicated `admin@aurel.com` account in a new database, configure the backend's `MONGODB_URI` and run `npm run seed:admin` in the backend directory. Save the temporary password privately. A second run leaves the existing credentials unchanged.
2. In the backend environment, set `ADMIN_USER_ID` to the printed 24-character ID. Only that ID can sign in. Leave it blank to disable access. The dedicated account cannot sign in through the regular user app.
3. In production, set `ADMIN_ORIGIN` on Render to the admin site's exact HTTPS origin. Keep `WEB_ORIGIN` set to the separate user app.
4. Sign in with the admin email and temporary password. On the next screen, choose and confirm a PIN, passphrase or pattern within five minutes. No user records are available before you complete this step.
5. Open **Security → Change password** to replace the temporary password. Under **Change app lock**, enter your current lock to switch methods. Use **Lock now** to hide the dashboard immediately. Refreshing an already unlocked tab keeps the remaining session time. A new visit still requires the lock. Draw and release your pattern or enter a PIN or passphrase and pause. Press Enter to check a typed entry immediately.

## Local development

Run `npm ci` and `npm run dev` here. Run the backend separately as usual. Admin uses Vite port 5174 and only proxies `/api/admin`. It reads the sibling backend's port for development. A standalone checkout can specify `API_PORT` in `.env.local` instead. Leave `ADMIN_ORIGIN` blank for local development with the default admin port. Keep all authentication and provider settings in the backend.

## Independent deployment

Publish this directory as its own repository and import it as a Vite project on Vercel. Build with `npm run build` and use `dist` as the output directory. The included `vercel.json` sends admin requests to the existing Render service. No database URI, app password or Cloudinary key belongs in this repository or the Vercel client. Set the final `ADMIN_ORIGIN` on Render after Vercel assigns the domain.

## Inbox

Feedback and problem reports arrive in **Inbox**. Select **New notification** to message individual eligible users or all current users. Replies default to off for announcements. Review the recipients and content before sending. Each delivery is private. The app checks for new messages while open.

## Scope and privacy

The overview summarizes registrations, last-used devices, list entries and uploads. Under **Users**, search or filter by status. The chevron opens a read-only version of the actual workspace. **Account details** shows profile, sessions, uploads and saved preferences, including content hidden from the user's navigation. Select a device in the user list to expand location and device details. With one result they open automatically. Light and Dark are independent admin modes saved in this browser. The viewer uses the user's saved design and the last reported system theme when available.

**Ban** revokes existing sessions and blocks sign-in. **Unban** restores sign-in. Permanent deletion requires retyping the user's email. If storage is unavailable, the account stays blocked and deletion can be retried. The shared category templates remain intact. These actions appear under **Admin activity**.

**Admin activity** lists actions taken in the console over the last 90 days. Names and filenames come from current records. Deleted records have descriptive labels. Consecutive repeats within five minutes on one page are grouped.

Online means an unlocked session reported activity within 75 seconds. The directory refreshes every 25 seconds. The current web and mobile apps report presence without optional location or extended device data. Basic sign-in labels and any earlier reports may still appear.

The viewer is an export from the frontend repository. To update it, run `npm run build:viewer` there, then commit the resulting `public/space` files here. No sibling repository is needed for the admin deployment.

The admin session expires after 30 minutes. Changing the designated account's password or app lock invalidates existing sessions. Sign out explicitly when finished. Authenticated administrator activity is recorded for 90 days. Protect downloaded files and tell your users who can access their data before enabling the console.
