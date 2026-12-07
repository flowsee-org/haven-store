export type HavenProduct = { slug:string; name:string; category:string; categorySlug?: string | null; price:number|null; image:string; gallery:string[]; badge:string; color:string[]; description:string; variants?:Array<{id:string;colorHex:string;colorName:string;size:string;stock:number;priceDiff:number}> };
const img=(id:number|string)=>`/images/products/${id}.webp`;
export const products:HavenProduct[]=[
{
slug:'pink-stripe-pants',name:'شلوار راحتی راه‌راه صورتی',category:'شلوار',categorySlug:'شلوار',price:750000,image:img('pink-edited'),gallery:[7582,7578,7579].map(img),badge:'راه‌راه',color:['#e7b4bd'],description:'طرح راه‌راه عمودی صورتی و سفید، با فرم آزاد و کمر بنددار. برای ترکیب با بالاپوش‌های ساده و روشن.',variants:[
{id:'pink-stripe-pants-صورتی-S',colorHex:'#e7b4bd',colorName:'صورتی',size:'S',stock:18,priceDiff:0},
{id:'pink-stripe-pants-صورتی-M',colorHex:'#e7b4bd',colorName:'صورتی',size:'M',stock:24,priceDiff:0},
{id:'pink-stripe-pants-صورتی-L',colorHex:'#e7b4bd',colorName:'صورتی',size:'L',stock:16,priceDiff:0},
{id:'pink-stripe-pants-صورتی-XL',colorHex:'#e7b4bd',colorName:'صورتی',size:'XL',stock:10,priceDiff:25000},
]},
{
slug:'yellow-gingham-pants',name:'شلوار چهارخانه زرد',category:'شلوار',categorySlug:'شلوار',price:800000,image:img('yellow-edited'),gallery:[7543,7544,7546,7565,7566,7572].map(img),badge:'چهارخانه',color:['#deb65b'],description:'چهارخانه‌های ریز زرد و سفید، با فرم آزاد. جزئیات پارچه و تن‌خور را در گالری ببینید.',variants:[
{id:'yellow-gingham-pants-زرد-S',colorHex:'#deb65b',colorName:'زرد',size:'S',stock:12,priceDiff:0},
{id:'yellow-gingham-pants-زرد-M',colorHex:'#deb65b',colorName:'زرد',size:'M',stock:20,priceDiff:0},
{id:'yellow-gingham-pants-زرد-L',colorHex:'#deb65b',colorName:'زرد',size:'L',stock:14,priceDiff:0},
{id:'yellow-gingham-pants-زرد-XL',colorHex:'#deb65b',colorName:'زرد',size:'XL',stock:8,priceDiff:30000},
]},
{
slug:'black-plaid-pants',name:'شلوار چهارخانه مشکی و سفید',category:'شلوار',categorySlug:'شلوار',price:720000,image:img('plaid-edited'),gallery:[7548,7549,7573,7577].map(img),badge:'چهارخانه',color:['#333333'],description:'شلوار آزاد با طرح چهارخانه مشکی و سفید و کمر بنددار؛ ترکیبی ساده برای لباس‌های روزمره.',variants:[
{id:'black-plaid-pants-مشکی-S',colorHex:'#333333',colorName:'مشکی',size:'S',stock:22,priceDiff:-10000},
{id:'black-plaid-pants-مشکی-M',colorHex:'#333333',colorName:'مشکی',size:'M',stock:28,priceDiff:0},
{id:'black-plaid-pants-مشکی-L',colorHex:'#333333',colorName:'مشکی',size:'L',stock:19,priceDiff:0},
{id:'black-plaid-pants-مشکی-XL',colorHex:'#333333',colorName:'مشکی',size:'XL',stock:11,priceDiff:20000},
]},
{
slug:'blue-stripe-pants',name:'شلوار راحتی راه‌راه آبی',category:'شلوار',categorySlug:'شلوار',price:780000,image:img(7559),gallery:[7540,7542,7559,7560].map(img),badge:'راه‌راه',color:['#9db5cd'],description:'راه‌راه‌های آبی روشن و سفید با فرم آزاد و کمر بنددار. عکس‌های محصول و تن‌خور را کنار هم بررسی کنید.',variants:[
{id:'blue-stripe-pants-آبی-S',colorHex:'#9db5cd',colorName:'آبی',size:'S',stock:15,priceDiff:0},
{id:'blue-stripe-pants-آبی-M',colorHex:'#9db5cd',colorName:'آبی',size:'M',stock:21,priceDiff:0},
{id:'blue-stripe-pants-آبی-L',colorHex:'#9db5cd',colorName:'آبی',size:'L',stock:17,priceDiff:0},
{id:'blue-stripe-pants-آبی-XL',colorHex:'#9db5cd',colorName:'آبی',size:'XL',stock:9,priceDiff:25000},
]},
{
slug:'lilac-plaid-pants',name:'شلوار چهارخانه یاسی',category:'شلوار',categorySlug:'شلوار',price:760000,image:img(7533),gallery:[7533,7535].map(img),badge:'چهارخانه',color:['#c1b2ca'],description:'شلوار راحتی یاسی با طرح چهارخانه و بند کمر. نمای نزدیک بافت در گالری قرار دارد.',variants:[
{id:'lilac-plaid-pants-یاسی-S',colorHex:'#c1b2ca',colorName:'یاسی',size:'S',stock:14,priceDiff:0},
{id:'lilac-plaid-pants-یاسی-M',colorHex:'#c1b2ca',colorName:'یاسی',size:'M',stock:20,priceDiff:0},
{id:'lilac-plaid-pants-یاسی-L',colorHex:'#c1b2ca',colorName:'یاسی',size:'L',stock:13,priceDiff:0},
{id:'lilac-plaid-pants-یاسی-XL',colorHex:'#c1b2ca',colorName:'یاسی',size:'XL',stock:7,priceDiff:30000},
]},
{
slug:'caramel-tee',name:'تیشرت آجری با گلدوزی کوچک',category:'تیشرت',categorySlug:'تیشرت',price:400000,image:img(7552),gallery:[7552,7554].map(img),badge:'ساده',color:['#b36e4c'],description:'تیشرت آستین‌کوتاه آجری با بافت راه‌دار و گلدوزی کوچک روی سینه. نمای پشت را در گالری ببینید.',variants:[
{id:'caramel-tee-قهوه‌ای-S',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'S',stock:25,priceDiff:0},
{id:'caramel-tee-قهوه‌ای-M',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'M',stock:30,priceDiff:0},
{id:'caramel-tee-قهوه‌ای-L',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'L',stock:22,priceDiff:0},
{id:'caramel-tee-قهوه‌ای-XL',colorHex:'#b36e4c',colorName:'قهوه‌ای',size:'XL',stock:16,priceDiff:15000},
]},
{
slug:'striped-tee',name:'تیشرت راه‌راه کرم و سرمه‌ای',category:'تیشرت',categorySlug:'تیشرت',price:420000,image:img(7557),gallery:[7556,7557,7558].map(img),badge:'راه‌راه',color:['#eee6d4','#252c3a'],description:'تیشرت یقه‌گرد با راه‌راه‌های افقی کرم و سرمه‌ای؛ جزئیات بافت و برچسب در عکس‌های محصول قابل مشاهده است.',variants:[
{id:'striped-tee-کرم-S',colorHex:'#eee6d4',colorName:'کرم',size:'S',stock:18,priceDiff:0},
{id:'striped-tee-کرم-M',colorHex:'#eee6d4',colorName:'کرم',size:'M',stock:24,priceDiff:0},
{id:'striped-tee-سرمه‌ای-S',colorHex:'#252c3a',colorName:'سرمه‌ای',size:'S',stock:16,priceDiff:-5000},
{id:'striped-tee-سرمه‌ای-M',colorHex:'#252c3a',colorName:'سرمه‌ای',size:'M',stock:20,priceDiff:0},
]},
{
slug:'cream-top',name:'بلوز آزاد کرم',category:'بلوز',categorySlug:'بلوز',price:580000,image:img(7561),gallery:[7561,7563].map(img),badge:'ساده',color:['#efe7d5'],description:'بلوز کرم با آستین بلند و فرم آزاد. یک بالاپوش ساده برای همراهی با شلوارهای طرح‌دار.',variants:[
{id:'cream-top-کرم-S',colorHex:'#efe7d5',colorName:'کرم',size:'S',stock:20,priceDiff:0},
{id:'cream-top-کرم-M',colorHex:'#efe7d5',colorName:'کرم',size:'M',stock:26,priceDiff:0},
{id:'cream-top-کرم-L',colorHex:'#efe7d5',colorName:'کرم',size:'L',stock:18,priceDiff:0},
{id:'cream-top-کرم-XL',colorHex:'#efe7d5',colorName:'کرم',size:'XL',stock:12,priceDiff:20000},
]}
];
export const photo=(id:string,width=900)=>id.startsWith('/')?id:`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
