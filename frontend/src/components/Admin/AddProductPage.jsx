import { useDispatch } from "react-redux";
import { createProduct } from "../../redux/slices/adminProductSlice";
import ProductForm from "./ProductForm";

const AddProductPage = () => {
  const dispatch = useDispatch();

  const handleCreateProduct = (productData) => {
    return dispatch(createProduct(productData)).unwrap();
  };

  return <ProductForm onSubmit={handleCreateProduct} />;
};

export default AddProductPage;
