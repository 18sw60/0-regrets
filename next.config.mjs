const securityHeaders=[
  {key:"X-Frame-Options",value:"DENY"},
  {key:"X-Content-Type-Options",value:"nosniff"},
  {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
  {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
  {key:"Cross-Origin-Opener-Policy",value:"same-origin"},
];
export default {
  devIndicators:false,
  // Shared hosting often has tight thread/process limits. Keep Next's
  // production build worker pool small so page-data collection can start.
  experimental:{cpus:1,webpackMemoryOptimizations:true},
  distDir:process.env.NODE_ENV==="development"?".next-dev":".next",
  async headers(){return [{source:"/:path*",headers:securityHeaders},{source:"/orders/:path*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"},{key:"Referrer-Policy",value:"no-referrer"},{key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"}]}]},
};
