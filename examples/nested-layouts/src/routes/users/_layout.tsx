import { Outlet } from "@szaranger/isomorphic-react-client";
import Layout from "../../shared/components/Layout.js";

export default function UsersLayoutRoute() {
  return (
    <Layout title="User">
      <div className="users-layout">
        <Outlet />
      </div>
    </Layout>
  );
}
