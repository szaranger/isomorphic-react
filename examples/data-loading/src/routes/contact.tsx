import { type ActionFunctionArgs, Form, useActionData } from "@szaranger/isomorphic-react-client";
import Layout from "../shared/components/Layout.js";

type ContactActionData = { ok: true; name: string } | { ok: false; error: string };

export async function action({ request }: ActionFunctionArgs): Promise<ContactActionData> {
  const formData = await request.formData();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "Name is required" };
  return { ok: true, name };
}

export default function ContactRoute() {
  const data = useActionData() as ContactActionData | undefined;
  return (
    <Layout title="Contact">
      <p>Send a message.</p>
      <Form method="post">
        <label>
          Name
          <input name="name" aria-label="Name" />
        </label>
        <button type="submit">Send</button>
      </Form>
      {data?.ok ? <p role="status">Thanks, {data.name}!</p> : null}
      {data && !data.ok ? <p role="alert">{data.error}</p> : null}
    </Layout>
  );
}
