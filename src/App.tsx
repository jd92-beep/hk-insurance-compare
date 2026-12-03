import { lazy } from "react";
import { Route, Routes } from "react-router";
import Layout from "@/components/Layout";
import { InsuranceDataProvider } from "@/providers/InsuranceDataProvider";
import { CompareProvider } from "@/providers/CompareProvider";
import { FavoritesProvider } from "@/providers/FavoritesProvider";
import { SearchProvider } from "@/providers/SearchProvider";
import Placeholder from "@/pages/Placeholder";

// Every route page is lazy so the critical path stays shell + vendors only.
const Home = lazy(() => import("@/pages/Home"));
const TravelStart = lazy(() => import("@/pages/TravelStart"));
const Categories = lazy(() => import("@/pages/Categories"));
const CategoryDetail = lazy(() => import("@/pages/CategoryDetail"));
const ProductDetail = lazy(() => import("@/pages/ProductDetail"));
const Favorites = lazy(() => import("@/pages/Favorites"));
const Compare = lazy(() => import("@/pages/Compare"));
const Insurers = lazy(() => import("@/pages/Insurers"));
const InsurerDetail = lazy(() => import("@/pages/InsurerDetail"));
const Guides = lazy(() => import("@/pages/Guides"));
const Vhis = lazy(() => import("@/pages/Vhis"));
const About = lazy(() => import("@/pages/About"));
const DataQuality = lazy(() => import("@/pages/DataQuality"));
const Documents = lazy(() => import("@/pages/Documents"));

export default function App() {
  return (
    <InsuranceDataProvider>
      <CompareProvider>
        <FavoritesProvider>
          <SearchProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="travel/start" element={<TravelStart />} />
                <Route path="categories" element={<Categories />} />
                <Route path="category/:categoryId" element={<CategoryDetail />} />
                <Route path="product/:productId" element={<ProductDetail />} />
                <Route path="products/:productId" element={<ProductDetail />} />
                <Route path="favorites" element={<Favorites />} />
                <Route path="compare" element={<Compare />} />
                <Route path="insurers" element={<Insurers />} />
                <Route path="insurers/:insurerKey" element={<InsurerDetail />} />
                <Route path="insurer/:insurerKey" element={<InsurerDetail />} />
                <Route path="guides" element={<Guides />} />
                <Route path="vhis" element={<Vhis />} />
                <Route path="about" element={<About />} />
                <Route path="data-quality" element={<DataQuality />} />
                <Route path="documents" element={<Documents />} />
                <Route
                  path="*"
                  element={<Placeholder title="404" description="呢一頁唔存在。" />}
                />
              </Route>
            </Routes>
          </SearchProvider>
        </FavoritesProvider>
      </CompareProvider>
    </InsuranceDataProvider>
  );
}
