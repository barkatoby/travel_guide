import { Suspense } from "react";
import { Loading } from "@/components/states";
import { CountryScreen } from "@/features/countries/country-screen";

export default function Page({ params }: PageProps<"/laender/[code]">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ code }) => (
        <CountryScreen code={code} />
      ))}
    </Suspense>
  );
}
