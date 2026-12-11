import {
  AllFiltersForm,
  AllFiltersHeader,
} from "@/components/search/AllFiltersForm";

export const metadata = {
  title: "Tous les filtres",
  description: "Recherche détaillée Autiva — tous les critères de recherche.",
};

export default function AllFiltersPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <AllFiltersHeader />
      <AllFiltersForm />
    </div>
  );
}
