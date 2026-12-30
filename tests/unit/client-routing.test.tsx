import {
  type ActionFunctionArgs,
  Form,
  Link,
  type LoaderFunctionArgs,
  Outlet,
  useActionData,
  useLoaderData,
} from "@szaranger/isomorphic-react-client";
import { renderToString } from "react-dom/server";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

describe("client route API", () => {
  it("uses the provider's context for layouts, links, forms, loaders and actions", async () => {
    function Layout() {
      return (
        <main>
          <Outlet />
        </main>
      );
    }

    function Page() {
      const { id } = useLoaderData<typeof loader>();
      const actionData = useActionData<typeof action>();
      return (
        <>
          <Link to="/">User {id}</Link>
          <Form method="post">
            <button type="submit">Send</button>
          </Form>
          {actionData && <p>{actionData.message}</p>}
        </>
      );
    }

    function loader({ params }: LoaderFunctionArgs) {
      return { id: params.id };
    }

    async function action({ request }: ActionFunctionArgs) {
      const data = await request.formData();
      return { message: `Hello ${data.get("name")}` };
    }

    const router = createMemoryRouter(
      [
        {
          path: "/",
          Component: Layout,
          children: [{ path: "users/:id", Component: Page, loader, action }],
        },
      ],
      { initialEntries: ["/users/42"] },
    );

    if (!router.state.initialized) {
      await new Promise<void>((resolve) => {
        const unsubscribe = router.subscribe((state) => {
          if (state.initialized) {
            unsubscribe();
            resolve();
          }
        });
      });
    }
    let html = renderToString(<RouterProvider router={router} />);
    expect(html).toContain('<a href="/"');
    expect(html).toContain("User <!-- -->42</a>");
    expect(html).toContain('method="post"');

    const formData = new FormData();
    formData.set("name", "Ada");
    await router.navigate("/users/42", { formMethod: "post", formData });
    html = renderToString(<RouterProvider router={router} />);
    expect(html).toContain("Hello Ada");
  });
});
