import { Link } from "@szaranger/isomorphic-react-client";
import Layout from "../shared/components/Layout.js";

export default function IndexRoute() {
  return (
    <Layout title="Isomorphic JavaScript">
      <p>Hello from a server-rendered React app.</p>
      <p>
        <Link to="/about">About</Link>
      </p>
      <p>
        <Link to="/users/42">User 42</Link>
      </p>
      <p>
        <Link to="/contact">Contact</Link>
      </p>
    </Layout>
  );
}

