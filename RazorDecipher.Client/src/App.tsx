import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import HomePage from "./pages/HomePage";
import IngredientsPage from "./pages/IngredientsPage";
import PurchasesPage from "./pages/PurchasesPage";
import LoginPage from "./pages/LoginPage";
import AccountPage from "./pages/AccountPage";
import { RequireAnon, RequireAuth } from "./auth/RequireAuth";
import { AuthProvider } from "./auth/AuthContext";
import RecipesListPage from "./pages/Recipes/RecipesListPage";
import RecipeNewPage from "./pages/Recipes/RecipeNewPage";
import RecipeEditPage from "./pages/Recipes/RecipeEditPage";
import IngredientEditPage from "./pages/IngredientEditPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            {/* Public */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<RequireAnon><LoginPage /></RequireAnon>} />

            {/* Authed */}
            <Route path="/purchases" element={<RequireAuth><PurchasesPage /></RequireAuth>} />

            {/* Ingredients */}
            <Route path="/ingredients" element={<IngredientsPage />} />
            <Route path="/ingredients/:id" element={<IngredientEditPage />} />

            {/* Recipes */}
            <Route path="/recipes" element={<RequireAuth><RecipesListPage /></RequireAuth>} />
            <Route path="/recipes/new" element={<RequireAuth><RecipeNewPage /></RequireAuth>} />
            <Route path="/recipes/:id" element={<RequireAuth><RecipeEditPage /></RequireAuth>} />

            <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
