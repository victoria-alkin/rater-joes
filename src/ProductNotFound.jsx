import { useLocation } from "react-router-dom";
import NotFound from "./NotFound";

export default function ProductNotFound() {
  const fromRecipe = useLocation().state?.fromRecipe;
  return (
    <NotFound
      title="Product not found"
      message="This product may have been deleted or is no longer available. Try searching for it instead."
      backTo={fromRecipe}
      backLabel="Back to recipe"
    />
  );
}
