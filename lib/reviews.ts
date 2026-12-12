import { storeDatabase, catalogProducts } from "./orders";

export type PublicReview = { id:string; name:string; rating:number; title:string; body:string; created_at:string };
export type AdminReview = PublicReview & { slug:string; email:string; status:string };

function db() {
  const database = storeDatabase();
  database.exec(`CREATE TABLE IF NOT EXISTS product_reviews (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), title TEXT NOT NULL,
    body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','approved','rejected')),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS product_reviews_one_per_email ON product_reviews(slug, email COLLATE NOCASE);
  CREATE INDEX IF NOT EXISTS product_reviews_public ON product_reviews(slug,status,created_at DESC);`);
  return database;
}

export function publicReviews(slug:string) {
  const database=db();
  const reviews=database.prepare("SELECT id,name,rating,title,body,created_at FROM product_reviews WHERE slug=? AND status='approved' ORDER BY created_at DESC LIMIT 100").all(slug) as PublicReview[];
  const summary=database.prepare("SELECT COUNT(*) count, AVG(rating) average FROM product_reviews WHERE slug=? AND status='approved'").get(slug) as {count:number;average:number|null};
  return {reviews,count:summary.count,average:summary.average||0};
}

export function submitReview(value:unknown) {
  if(!value || typeof value!=="object")throw Error("Complete the review form.");
  const input=value as Record<string,unknown>;
  const slug=String(input.slug||"").trim();
  const name=String(input.name||"").trim().replace(/\s+/g," ");
  const email=String(input.email||"").trim().toLowerCase();
  const title=String(input.title||"").trim();
  const body=String(input.body||"").trim();
  const rating=Number(input.rating);
  if(input.website)throw Error("Could not submit this review.");
  if(!catalogProducts().some(product=>product.slug===slug))throw Error("Product not found.");
  if(name.length<2||name.length>60)throw Error("Enter a display name between 2 and 60 characters.");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error("Enter a valid email address.");
  if(!Number.isInteger(rating)||rating<1||rating>5)throw Error("Choose a rating from 1 to 5 stars.");
  if(title.length>100)throw Error("Keep the title under 100 characters.");
  if(body.length<20||body.length>1500)throw Error("Write between 20 and 1,500 characters about your experience.");
  const database=db(),now=new Date().toISOString();
  try { database.prepare("INSERT INTO product_reviews(id,slug,name,email,rating,title,body,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'pending',?,?)").run(crypto.randomUUID(),slug,name,email,rating,title,body,now,now); }
  catch(error) { if(error instanceof Error&&error.message.includes("UNIQUE"))throw Error("You have already submitted a review for this product."); throw error; }
}

export function adminReviews() {
  return db().prepare("SELECT id,slug,name,email,rating,title,body,status,created_at FROM product_reviews ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC LIMIT 200").all() as AdminReview[];
}

export function moderateReview(id:string,status:"approved"|"rejected",actorId:string) {
  if(!["approved","rejected"].includes(status))throw Error("Invalid review decision.");
  const database=db();
  const result=database.prepare("UPDATE product_reviews SET status=?,updated_at=? WHERE id=?").run(status,new Date().toISOString(),id);
  if(!result.changes)throw Error("Review not found.");
  database.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"review.moderated","review",id,JSON.stringify({status}),new Date().toISOString());
}
