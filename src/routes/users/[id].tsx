import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router-dom";

type UserLoaderData = { id: string };

export function loader({ params }: LoaderFunctionArgs): UserLoaderData {
  return { id: params.id ?? "unknown" };
}

export default function UserRoute() {
  const data = useLoaderData() as UserLoaderData;
  return (
    <>
      <p>User: {data.id}</p>
      <p>
        <Link to="/">Go home</Link>
      </p>
    </>
  );
}
