/**
 * Preview catalog shown when no database is configured.
 * Every garment opens with a clean flat-lay photograph and keeps the remaining
 * shots (detail, on-body, styling) in its gallery, so product tiles stay
 * consistent from the home page to the listing.
 */
export type HavenProduct = {
  slug:string;
  name:string;
  category:string;
  categorySlug?: string | null;
  price:number|null;
  /** Previous price, rendered struck through next to the current one. */
  oldPrice?:number;
  image:string;
  gallery:string[];
  badge:string;
  /** Short merchandising line shown next to the name. */
  tag?:string;
  color:string[];
  description:string;
  /** ISO timestamp of when the product was added to the catalog (live products only). */
  createdAt?: string;
  variants?:Array<{id:string;colorHex:string;colorName:string;size:string;stock:number;priceDiff:number}>;
};
const img=(id:number|string)=>`/images/products/${id}.webp`;

export const products:HavenProduct[]=[
{
  slug:'pink-stripe-pants',name:'شلوار راحتی راه‌راه صورتی',category:'شلوار',categorySlug:'pants',price:750000,oldPrice:890000,image:img('pink-edited'),gallery:[7579,7578,7582].map(img),badge:'راه‌راه',tag:'پارچه‌ی نخی سبک، کمر کشی و بند',color:['#e7b4bd'],description:'شلوار راحتی با راه‌راه‌های عمودی صورتی و سفید، فرم آزاد و کمر کشی با بند. برای روزهای خانه و بیرون، با یک تی‌شرت ساده ست می‌شود.',variants:[
  {id:'pink-stripe-pants-صورتی-S',colorHex:'#e7b4bd',colorName:'صورتی',size:'S',stock:18,priceDiff:0},
  {id:'pink-stripe-pants-صورتی-M',colorHex:'#e7b4bd',colorName:'صورتی',size:'M',stock:24,priceDiff:0},
  {id:'pink-stripe-pants-صورتی-L',colorHex:'#e7b4bd',colorName:'صورتی',size:'L',stock:16,priceDiff:0},
  {id:'pink-stripe-pants-صورتی-XL',colorHex:'#e7b4bd',colorName:'صورتی',size:'XL',stock:10,priceDiff:25000},
]},
{
  slug:'yellow-gingham-pants',name:'شلوار چهارخانه زرد',category:'شلوار',categorySlug:'pants',price:820000,oldPrice:950000,image:img('yellow-edited'),gallery:[7544,7543,7546,7565,7566,7572].map(img),badge:'چهارخانه',tag:'چهارخانه‌ی ریز، کمر بنددار',color:['#deb65b'],description:'شلوار آزاد با چهارخانه‌های ریز زرد و سفید، کمر کشی و بند پارچه‌ای. رنگ گرم و روشنش با بالاپوش‌های کرم و سفید خوب می‌نشیند.',variants:[
  {id:'yellow-gingham-pants-زرد-S',colorHex:'#deb65b',colorName:'زرد',size:'S',stock:12,priceDiff:0},
  {id:'yellow-gingham-pants-زرد-M',colorHex:'#deb65b',colorName:'زرد',size:'M',stock:20,priceDiff:0},
  {id:'yellow-gingham-pants-زرد-L',colorHex:'#deb65b',colorName:'زرد',size:'L',stock:14,priceDiff:0},
  {id:'yellow-gingham-pants-زرد-XL',colorHex:'#deb65b',colorName:'زرد',size:'XL',stock:8,priceDiff:30000},
]},
{
  slug:'black-plaid-pants',name:'شلوار چهارخانه مشکی و سفید',category:'شلوار',categorySlug:'pants',price:780000,oldPrice:900000,image:img('plaid-edited'),gallery:[7548,7549,7573,7577].map(img),badge:'چهارخانه',tag:'طرح کلاسیک با فرم آزاد',color:['#333333'],description:'شلوار فرم آزاد با چهارخانه‌ی مشکی و سفید و کمر کشی. طرحی خنثی که با هر رنگ بالاپوشی جفت می‌شود.',variants:[
  {id:'black-plaid-pants-مشکی-S',colorHex:'#333333',colorName:'مشکی',size:'S',stock:22,priceDiff:-10000},
  {id:'black-plaid-pants-مشکی-M',colorHex:'#333333',colorName:'مشکی',size:'M',stock:28,priceDiff:0},
  {id:'black-plaid-pants-مشکی-L',colorHex:'#333333',colorName:'مشکی',size:'L',stock:19,priceDiff:0},
  {id:'black-plaid-pants-مشکی-XL',colorHex:'#333333',colorName:'مشکی',size:'XL',stock:11,priceDiff:20000},
]},
{
  slug:'blue-stripe-pants',name:'شلوار راحتی راه‌راه آبی',category:'شلوار',categorySlug:'pants',price:780000,oldPrice:890000,image:img(7559),gallery:[7540,7542,7560].map(img),badge:'راه‌راه',tag:'راه‌راه روشن، پارچه‌ی سبک',color:['#9db5cd'],description:'شلوار راحتی با راه‌راه‌های آبی روشن و سفید، فرم آزاد و کمر کشی. سبک و خنک برای روزهای گرم.',variants:[
  {id:'blue-stripe-pants-آبی-S',colorHex:'#9db5cd',colorName:'آبی',size:'S',stock:15,priceDiff:0},
  {id:'blue-stripe-pants-آبی-M',colorHex:'#9db5cd',colorName:'آبی',size:'M',stock:21,priceDiff:0},
  {id:'blue-stripe-pants-آبی-L',colorHex:'#9db5cd',colorName:'آبی',size:'L',stock:17,priceDiff:0},
  {id:'blue-stripe-pants-آبی-XL',colorHex:'#9db5cd',colorName:'آبی',size:'XL',stock:9,priceDiff:25000},
]},
{
  slug:'lilac-plaid-pants',name:'شلوار چهارخانه یاسی',category:'شلوار',categorySlug:'pants',price:760000,oldPrice:880000,image:img(7533),gallery:[7535,7549].map(img),badge:'چهارخانه',tag:'یاسی آرام با کمر کشی',color:['#c1b2ca'],description:'شلوار راحتی یاسی با چهارخانه‌ی ظریف و کمر بنددار. رنگ آرامش با خاکستری، کرم و سفید ترکیب خوبی می‌سازد.',variants:[
  {id:'lilac-plaid-pants-یاسی-S',colorHex:'#c1b2ca',colorName:'یاسی',size:'S',stock:14,priceDiff:0},
  {id:'lilac-plaid-pants-یاسی-M',colorHex:'#c1b2ca',colorName:'یاسی',size:'M',stock:20,priceDiff:0},
  {id:'lilac-plaid-pants-یاسی-L',colorHex:'#c1b2ca',colorName:'یاسی',size:'L',stock:13,priceDiff:0},
  {id:'lilac-plaid-pants-یاسی-XL',colorHex:'#c1b2ca',colorName:'یاسی',size:'XL',stock:7,priceDiff:30000},
]},
{
  slug:'caramel-tee',name:'تیشرت آجری با گلدوزی کوچک',category:'تیشرت',categorySlug:'tees',price:400000,oldPrice:480000,image:img(7552),gallery:[7554].map(img),badge:'ساده',tag:'بافت راه‌دار با گلدوزی کوچک',color:['#b36e4c'],description:'تی‌شرت آستین‌کوتاه آجری با بافت راه‌دار و گلدوزی کوچک روی سینه. فرم کمی چسبان و کوتاه؛ برای ست با شلوارهای آزاد.',variants:[
  {id:'caramel-tee-قهوه‌ای-S',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'S',stock:25,priceDiff:0},
  {id:'caramel-tee-قهوه‌ای-M',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'M',stock:30,priceDiff:0},
  {id:'caramel-tee-قهوه‌ای-L',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'L',stock:22,priceDiff:0},
  {id:'caramel-tee-قهوه‌ای-XL',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'XL',stock:16,priceDiff:15000},
]},
{
  slug:'striped-tee',name:'تیشرت راه‌راه کرم و سرمه‌ای',category:'تیشرت',categorySlug:'tees',price:420000,image:img(7557),gallery:[7556,7558].map(img),badge:'راه‌راه',tag:'یقه گرد، راه‌راه افقی',color:['#eee6d4','#252c3a'],description:'تی‌شرت یقه‌گرد با راه‌راه‌های افقی کرم و سرمه‌ای. پارچه‌ی نخی و فرم آزاد؛ ساده و بی‌دردسر برای هر روز.',variants:[
  {id:'striped-tee-کرم-S',colorHex:'#eee6d4',colorName:'کرم',size:'S',stock:18,priceDiff:0},
  {id:'striped-tee-کرم-M',colorHex:'#eee6d4',colorName:'کرم',size:'M',stock:24,priceDiff:0},
  {id:'striped-tee-سرمه‌ای-S',colorHex:'#252c3a',colorName:'سرمه‌ای',size:'S',stock:16,priceDiff:-5000},
  {id:'striped-tee-سرمه‌ای-M',colorHex:'#252c3a',colorName:'سرمه‌ای',size:'M',stock:20,priceDiff:0},
]},
{
  slug:'cream-oversized-top',name:'بلوز آزاد کرم',category:'بلوز',categorySlug:'tops',price:580000,oldPrice:690000,image:img(7561),gallery:[7563].map(img),badge:'ساده',tag:'آستین بلند و فرم گشاد',color:['#efe7d5'],description:'بلوز کرم با آستین بلند و فرم گشاد؛ یک بالاپوش ساده که با شلوارهای چهارخانه و راه‌راه ست می‌شود.',variants:[
  {id:'cream-oversized-top-کرم-S',colorHex:'#efe7d5',colorName:'کرم',size:'S',stock:20,priceDiff:0},
  {id:'cream-oversized-top-کرم-M',colorHex:'#efe7d5',colorName:'کرم',size:'M',stock:26,priceDiff:0},
  {id:'cream-oversized-top-کرم-L',colorHex:'#efe7d5',colorName:'کرم',size:'L',stock:18,priceDiff:0},
  {id:'cream-oversized-top-کرم-XL',colorHex:'#efe7d5',colorName:'کرم',size:'XL',stock:12,priceDiff:20000},
]},
{
  slug:'cream-yellow-set',name:'ست بلوز کرم و شلوار چهارخانه زرد',category:'ست',categorySlug:'sets',price:1180000,oldPrice:1350000,image:img(7565),gallery:[7566,7572,7544].map(img),badge:'ست',tag:'دو تکه و آماده‌ی پوشیدن',color:['#efe7d5','#deb65b'],description:'ست دو تکه از بلوز کرم اورسایز و شلوار چهارخانه‌ی زرد. همان ترکیبی که در عکس می‌بینی، با هم و با قیمتی کمتر از خرید جداگانه.',variants:[
  {id:'cream-yellow-set-زرد-S',colorHex:'#deb65b',colorName:'زرد',size:'S',stock:9,priceDiff:0},
  {id:'cream-yellow-set-زرد-M',colorHex:'#deb65b',colorName:'زرد',size:'M',stock:12,priceDiff:0},
  {id:'cream-yellow-set-زرد-L',colorHex:'#deb65b',colorName:'زرد',size:'L',stock:8,priceDiff:0},
]}
];
export const photo=(id:string,width=900)=>id.startsWith('/')?id:`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
