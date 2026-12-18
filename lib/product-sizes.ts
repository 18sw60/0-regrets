export const productSizes = (_slug: string) => ["S", "M", "L", "XL"];
export const isProductSize = (slug: string, size: string) => productSizes(slug).includes(size);
