export const productSizes = (slug: string) => slug.startsWith("ferrari-racing-jacket-") ? ["S", "M", "L"] : ["S", "M", "L", "XL"];
export const isProductSize = (slug: string, size: string) => productSizes(slug).includes(size);
