import { Link } from "@szaranger/isomorphic-react-client";
import Layout from "../shared/components/Layout.js";

export default function AboutRoute() {
  return (
    <Layout title="About">
      <p>About this app.</p>
      <p>
        <Link to="/">Go home</Link>
      </p>
    </Layout>
  );
}
