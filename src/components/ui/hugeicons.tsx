import type { ComponentType } from 'react';
import { HugeiconsIcon, type HugeiconsIconProps, type IconSvgElement } from '@hugeicons/react';
import {
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowDownLeft01Icon,
  ArrowLeft01Icon,
  ArrowLeftRightIcon,
  ArrowUp01Icon,
  BadgeCheckIcon,
  BoxIcon,
  CalendarDaysIcon,
  Call02Icon,
  Camera01Icon,
  Cancel01Icon,
  ChartDownIcon,
  ChartUpIcon,
  CheckmarkCircle02Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  Clock01Icon,
  Copy01Icon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Delete02Icon,
  DeliveryTruck01Icon,
  DiscountTag01Icon,
  EyeIcon,
  EyeOffIcon,
  FavouriteIcon,
  FilterHorizontalIcon,
  GridViewIcon,
  HeadphonesIcon,
  HelpCircleIcon,
  Home01Icon,
  Image01Icon,
  ImageAdd01Icon,
  InboxIcon,
  InformationCircleIcon,
  KeyboardIcon,
  KeyRoundIcon,
  Leaf01Icon,
  LinkSquare01Icon,
  ListViewIcon,
  Loading03Icon,
  LockKeyIcon,
  Logout01Icon,
  Mail01Icon,
  MapPinIcon,
  Menu01Icon,
  MinusSignIcon,
  NfcIcon,
  Notification01Icon,
  Package01Icon,
  PackageCheckIcon,
  PackageOpenIcon,
  PencilEdit01Icon,
  PercentIcon,
  PlusSignIcon,
  ReceiptIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  RulerIcon,
  Search01Icon,
  SendIcon,
  Settings02Icon,
  ShieldCheckIcon,
  Shirt01Icon,
  ShoppingBag01Icon,
  ShoppingCart01Icon,
  SparklesIcon,
  StarHalfIcon,
  StarIcon,
  Store01Icon,
  Tag01Icon,
  Tick01Icon,
  TriangleAlertIcon,
  ThumbsUpIcon,
  Upload01Icon,
  UserGroupIcon,
  UserIcon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons';

export type HugeIconComponent = ComponentType<Omit<HugeiconsIconProps, 'icon'>>;

function createIcon(icon: IconSvgElement): HugeIconComponent {
  return function HugeIconAdapter(props) {
    return <HugeiconsIcon icon={icon} strokeWidth={1.8} {...props} />;
  };
}

export const AlertCircle = createIcon(AlertCircleIcon);
export const AlertTriangle = createIcon(TriangleAlertIcon);
export const ArrowDown01 = createIcon(ArrowDown01Icon);
export const ArrowDownLeft = createIcon(ArrowDownLeft01Icon);
export const ArrowLeft = createIcon(ArrowLeft01Icon);
export const ArrowLeftRight = createIcon(ArrowLeftRightIcon);
export const ArrowUp01 = createIcon(ArrowUp01Icon);
export const BadgeCheck = createIcon(BadgeCheckIcon);
export const Bell = createIcon(Notification01Icon);
export const Box = createIcon(BoxIcon);
export const CalendarDays = createIcon(CalendarDaysIcon);
export const Camera = createIcon(Camera01Icon);
export const Cancel = createIcon(Cancel01Icon);
export const Check = createIcon(Tick01Icon);
export const CheckCircle2 = createIcon(CheckmarkCircle02Icon);
export const ChevronDown = createIcon(ChevronDownIcon);
export const ChevronLeft = createIcon(ChevronLeftIcon);
export const ChevronRight = createIcon(ChevronRightIcon);
export const ChevronUp = createIcon(ChevronUpIcon);
export const Clock = createIcon(Clock01Icon);
export const Clock3 = createIcon(Clock01Icon);
export const Copy = createIcon(Copy01Icon);
export const CreditCard = createIcon(CreditCardIcon);
export const Dashboard = createIcon(DashboardSquare01Icon);
export const ExternalLink = createIcon(LinkSquare01Icon);
export const Eye = createIcon(EyeIcon);
export const EyeOff = createIcon(EyeOffIcon);
export const Grid = createIcon(GridViewIcon);
export const Headset = createIcon(HeadphonesIcon);
export const Heart = createIcon(FavouriteIcon);
export const HelpCircle = createIcon(HelpCircleIcon);
export const CircleHelp = createIcon(HelpCircleIcon);
export const Home = createIcon(Home01Icon);
export const Image = createIcon(Image01Icon);
export const ImageIcon = createIcon(Image01Icon);
export const ImagePlus = createIcon(ImageAdd01Icon);
export const Inbox = createIcon(InboxIcon);
export const Info = createIcon(InformationCircleIcon);
export const Keyboard = createIcon(KeyboardIcon);
export const KeyRound = createIcon(KeyRoundIcon);
export const Leaf = createIcon(Leaf01Icon);
export const List = createIcon(ListViewIcon);
export const LayoutGrid = createIcon(GridViewIcon);
export const LayoutDashboard = createIcon(DashboardSquare01Icon);
export const Loader2 = createIcon(Loading03Icon);
export const Lock = createIcon(LockKeyIcon);
export const LockKeyhole = createIcon(LockKeyIcon);
export const LogOut = createIcon(Logout01Icon);
export const Mail = createIcon(Mail01Icon);
export const MapPin = createIcon(MapPinIcon);
export const Menu = createIcon(Menu01Icon);
export const Minus = createIcon(MinusSignIcon);
export const Nfc = createIcon(NfcIcon);
export const Package = createIcon(Package01Icon);
export const PackageCheck = createIcon(PackageCheckIcon);
export const PackageOpen = createIcon(PackageOpenIcon);
export const Pencil = createIcon(PencilEdit01Icon);
export const Percent = createIcon(PercentIcon);
export const Phone = createIcon(Call02Icon);
export const Plus = createIcon(PlusSignIcon);
export const Receipt = createIcon(ReceiptIcon);
export const RefreshCw = createIcon(RefreshCwIcon);
export const RotateCcw = createIcon(RotateCcwIcon);
export const Ruler = createIcon(RulerIcon);
export const Search = createIcon(Search01Icon);
export const Send = createIcon(SendIcon);
export const Settings2 = createIcon(Settings02Icon);
export const ShieldCheck = createIcon(ShieldCheckIcon);
export const Shirt = createIcon(Shirt01Icon);
export const ShoppingBag = createIcon(ShoppingBag01Icon);
export const ShoppingCart = createIcon(ShoppingCart01Icon);
export const SlidersHorizontal = createIcon(FilterHorizontalIcon);
export const Sparkles = createIcon(SparklesIcon);
export const Star = createIcon(StarIcon);
export const StarHalf = createIcon(StarHalfIcon);
export const Store = createIcon(Store01Icon);
export const Tag = createIcon(Tag01Icon);
export const ThumbsUp = createIcon(ThumbsUpIcon);
export const Trash2 = createIcon(Delete02Icon);
export const TrendingDown = createIcon(ChartDownIcon);
export const TrendingUp = createIcon(ChartUpIcon);
export const Truck = createIcon(DeliveryTruck01Icon);
export const Upload = createIcon(Upload01Icon);
export const UserRound = createIcon(UserIcon);
export const Users = createIcon(UserGroupIcon);
export const Wallet = createIcon(Wallet01Icon);
export const X = createIcon(Cancel01Icon);
