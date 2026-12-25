import UrlShortener from '../components/UrlShortener';
import UsersUrls from '../components/UsersUrls';
import { selectAuthUser } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';

// Protected dashboard page (/dashboard):
// shows the URL creation form (with custom slug) and the user's created URLs list.
function DashboardPage() {
  const user = useAppSelector(selectAuthUser);

  // Avoid flashing an empty view during logout transition
  if (!user) return null;

  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="border-b border-gray-200 pb-4">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-600">
            Signed in as <span className="font-medium text-gray-900">{user.name}</span> (
            {user.email})
          </p>
        </div>

        <UrlShortener />
      </section>

      <UsersUrls />
    </div>
  );
}

export default DashboardPage;
