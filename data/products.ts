import {productCopy} from "./product-copy";
import tracksuitProducts from "./tracksuit-products.json";
export type GalleryPhoto = { id: number; label: string };
export type Product = {
  slug: string;
  name: string;
  category: "Hoodies" | "Tees" | "Trousers" | "Jackets" | "Tracksuits";
  color: string;
  price: number;
  description: string;
  gallery: GalleryPhoto[];
  attributes?:Record<string,string>;
  seoTitle?:string;
  seoDescription?:string;
};

const shots = (entries: [number, string][]): GalleryPhoto[] =>
  entries.map(([id, label]) => ({ id, label }));

// Keep this order in sync with the saved wishlist and bag item indexes.
const baseProducts: Product[] = [
  {
    slug: "evolve", name: "Evolve Hoodie", category: "Hoodies", color: "Slate blue", price: 2299,
    description: "A roomy slate hoodie with dropped shoulders, a kangaroo pocket, small chest lettering and an oversized Evolve graphic across the back.",
    gallery: shots([[7205,"Back print — natural pocket fit"],[7206,"Front — natural pocket fit"],[6258,"Styled fit"],[6259,"Hood and print"],[6262,"Chest detail"],[6269,"Seated fit"]]),
  },
  {
    slug: "cocoa-tee", name: "Angel Tee", category: "Tees", color: "Cocoa", price: 1499,
    description: "An easy oversized tee in cocoa with a small front graphic and a bold illustrated print on the back.",
    gallery: shots([[7209,"Back graphic — full fit"],[7210,"Front — full fit"],[6241,"Front"],[6240,"Full fit"],[6242,"Back graphic"]]),
  },
  {
    slug: "core-sand", name: "Core Hoodie", category: "Hoodies", color: "Sand", price: 2299,
    description: "The sand Core hoodie has a relaxed fit, a kangaroo pocket and a large graphic across the back.",
    gallery: shots([[6201,"Front"],[6200,"Side fit"],[6202,"Chest and pocket"],[6187,"Back graphic"],[6227,"Styled set"],[6243,"Back angle"],[6244,"Front with hood up"],[6245,"Front detail"],[6279,"Full back"],[6280,"Back print detail"],[6281,"Front angle"]]),
  },
  {
    slug: "guardians", name: "Guardians Tee", category: "Tees", color: "Black", price: 1499,
    description: "An oversized black tee with arched lettering at the chest and a large angel illustration on the back.",
    gallery: shots([[6214,"Front"],[6211,"Front detail"],[6210,"Back angle"],[6213,"Full back"],[6212,"Three-quarter back"],[6215,"Back print and fit"]]),
  },
  {
    slug: "core-black", name: "Core Hoodie", category: "Hoodies", color: "Black", price: 2299,
    description: "A relaxed black hoodie with tonal SMWR lettering, a roomy hood and a kangaroo pocket.",
    gallery: shots([[7002,"Front — seated fit"],[7208,"Front — full styled fit"],[6222,"Front"],[6223,"Side fit"],[6224,"Hood up"],[6225,"Full fit"],[6228,"Styled set"],[6229,"Seated fit"],[6250,"Full fit on model"],[6251,"Front on model"],[6252,"Hood detail"],[6253,"Tonal chest lettering"],[6256,"Seated on model"]]),
  },
  {
    slug: "ivory", name: "Studio Tee", category: "Tees", color: "Ivory", price: 1499,
    description: "An oversized ivory tee with red front lettering and a graphic illustration across the back.",
    gallery: shots([[7207,"Back graphic — full fit"],[6216,"Full front"],[6220,"Front detail"],[6221,"Styled front"],[6219,"Seated fit"],[6218,"Back graphic"]]),
  },
  {
    slug: "sweatpants-sand", name: "Core Trousers", category: "Trousers", color: "Sand", price: 2199,
    description: "Relaxed sand trousers with tonal SMWR lettering. Shown with the matching Core hoodie in styled photos.",
    gallery: shots([[6186,"Close-up — logo and fabric detail"],[6229,"Black and sand trousers — front styled fit"],[6226,"Black and sand trousers — alternate styled fit"],[6200,"Full side fit"],[6201,"Full front fit"],[6203,"Fabric and pocket detail"],[6227,"Matching set"],[6279,"Back fit"]]),
  },
  {
    slug: "sweatpants-black", name: "Core Trousers", category: "Trousers", color: "Black", price: 2199,
    description: "Relaxed black trousers with tonal SMWR lettering. Shown with the matching Core hoodie in styled photos.",
    gallery: shots([[6185,"Close-up — logo and fabric detail"],[6229,"Black and sand trousers — front styled fit"],[6226,"Black and sand trousers — alternate styled fit"],[6250,"Full front fit"],[6217,"Fabric detail"],[6254,"Logo and pocket detail"],[6252,"Full-length black trouser fit on model"]]),
  },
  {
    slug: "fallen-tee", name: "Fallen Tee", category: "Tees", color: "Black", price: 1499,
    description: "An oversized black graphic tee with red front lettering and a full back illustration.",
    gallery: shots([[7001,"Back graphic — studio view"],[6247,"Front angle"],[6246,"Full fit"],[6248,"Side fit"],[6249,"Back graphic — model view"]]),
  },
  {slug:"ferrari-racing-jacket-white",name:"Ferrari Racing Jacket",category:"Jackets",color:"White / Red",price:7999,description:"White and red Ferrari racing jacket with a zip front, stand collar, contrast piping, sponsor patches and an embroidered back graphic.",gallery:shots([[7100,"Back on model"],[7106,"Front on hanger"],[7107,"Front on model"],[7101,"Three-quarter front"],[7104,"Side detail"],[7102,"Seated fit"],[7111,"Back on hanger"]])},
  {slug:"ferrari-racing-jacket-black",name:"Ferrari Racing Jacket",category:"Jackets",color:"Black / Red",price:7999,description:"Black and red Ferrari racing jacket with a zip front, stand collar, contrast piping, sponsor patches and an embroidered back graphic.",gallery:shots([[7103,"Seated fit"],[7109,"Front on hanger"],[7105,"Front on model"],[7110,"Three-quarter fit"],[7108,"Back on model"]])},
  ...(tracksuitProducts as Product[]),
];

export const products: Product[] = baseProducts.map(product => {
  const copy=productCopy[product.slug];
  return copy ? {...product,...copy,attributes:{...product.attributes,...copy.attributes}} : product;
});
