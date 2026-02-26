import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import AccountPage from "./pages/AccountPage";
import { RequireAnon, RequireAuth } from "./auth/RequireAuth";
import { AuthProvider } from "./auth/AuthContext";
import RecipesListPage from "./pages/Recipes/RecipesListPage";
import RecipeNewPage from "./pages/Recipes/RecipeNewPage";
import RecipeEditPage from "./pages/Recipes/RecipeEditPage";
import PurchasesListPage from "./pages/Purchases/PurchasesListPage";
import PurchaseUploadPage from "./pages/Purchases/PurchaseUploadPage";
import PurchaseDetailPage from "./pages/Purchases/PurchaseDetailPage";
import IngredientEditPage from "./pages/Ingredients/IngredientEditPage";
import IngredientsPage from "./pages/Ingredients/IngredientsPage";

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
            {/* Purchases */}
            <Route path="/purchases" element={<RequireAuth><PurchasesListPage /></RequireAuth>} />
            <Route path="/purchases/upload" element={<RequireAuth><PurchaseUploadPage /></RequireAuth>} />
            <Route path="/purchases/:id" element={<RequireAuth><PurchaseDetailPage /></RequireAuth>} />

            {/* Ingredients */}
            <Route path="/ingredients" element={<RequireAuth><IngredientsPage /></RequireAuth>} />
            <Route path="/ingredients/:id" element={<RequireAuth><IngredientEditPage /></RequireAuth>} />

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
