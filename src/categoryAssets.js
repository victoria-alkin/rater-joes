// categoryAssets.js
import produceHeader from "./assets/category-banners/produce-header.webp";
import produceFooter from "./assets/category-banners/produce-footer.webp";
import produceThumb from "./assets/category-banners/produce-thumb.webp"
import frozenHeader from "./assets/category-banners/frozenfoods-header.webp";
import frozenFooter from "./assets/category-banners/frozenfoods-footer-v2.webp";
import frozenThumb from "./assets/category-banners/frozenfoods-thumb.webp"
import dessertsHeader from "./assets/category-banners/desserts-header.webp";
import dessertsFooter from "./assets/category-banners/desserts-footer.webp";
import dessertsThumb from "./assets/category-banners/desserts-thumb.webp"
import seasoningsHeader from "./assets/category-banners/seasonings-header.webp"
import seasoningsFooter from "./assets/category-banners/seasonings-footer.webp"
import seasoningsThumb from "./assets/category-banners/seasonings-thumb.webp"
import snacksHeader from "./assets/category-banners/snacks-header.webp"
import snacksFooter from "./assets/category-banners/snacks-footer.webp"
import snacksThumb from "./assets/category-banners/snacks-thumb.webp"
import readytoeatHeader from "./assets/category-banners/readytoeat-header.webp"
import readytoeatFooter from "./assets/category-banners/readytoeat-footer.webp"
import readytoeatThumb from "./assets/category-banners/readytoeat-thumb.webp"
import cheesesHeader from "./assets/category-banners/cheeses-header.webp"
import cheesesFooter from "./assets/category-banners/cheeses-footer.webp"
import cheesesThumb from "./assets/category-banners/cheeses-thumb.webp"
import bakeryHeader from "./assets/category-banners/bakery-header.webp"
import bakeryFooter from "./assets/category-banners/bakery-footer.webp"
import bakeryThumb from "./assets/category-banners/bakery-thumb.webp"
import dairyHeader from "./assets/category-banners/dairy-header.webp"
import dairyFooter from "./assets/category-banners/dairy-footer.webp"
import dairyThumb from "./assets/category-banners/dairy-thumb.webp"
import saucesdipsandspreadsHeader from "./assets/category-banners/saucesdipsandspreads-header.webp"
import saucesdipsandspreadsFooter from "./assets/category-banners/saucesdipsandspreads-footer-v2.webp"
import saucesdipsandspreadsThumb from "./assets/category-banners/saucesdipsandspreads-thumb-v2.webp"
import drinksHeader from "./assets/category-banners/drinks-header.webp"
import drinksFooter from "./assets/category-banners/drinks-footer.webp"
import drinksThumb from "./assets/category-banners/drinks-thumb.webp"
import deliHeader from "./assets/category-banners/deli-header.webp"
import deliFooter from  "./assets/category-banners/deli-footer.webp"
import deliThumb from "./assets/category-banners/deli-thumb.webp"
import pantryHeader from "./assets/category-banners/pantry-header-retouched.webp"
import pantryFooter from "./assets/category-banners/pantry-footer-retouched.webp"
import pantryThumb from "./assets/category-banners/pantry-thumb-retouched.webp"
import meatandseafoodHeader from "./assets/category-banners/meatandseafood-header.webp"
import meatandseafoodFooter from "./assets/category-banners/meatandseafood-footer.webp"
import meatandseafoodThumb from "./assets/category-banners/meatandseafood-thumb.webp"
import winesandliquorsHeader from "./assets/category-banners/winesandliquors-header.webp"
import winesandliquorsFooter from "./assets/category-banners/winesandliquors-footer.webp"
import winesandliquorsThumb from "./assets/category-banners/winesandliquors-thumb.webp"
import plantsandflowersHeader from "./assets/category-banners/plantsandflowers-header.webp"
import plantsandflowersFooter from "./assets/category-banners/plantsandflowers-footer.webp"
import plantsandflowersThumb from "./assets/category-banners/plantsandflowers-thumb.webp"
import skincareHeader from "./assets/category-banners/skincare-beauty-header.webp"
import skincareFooter from "./assets/category-banners/skincare-beauty-footer.webp"
import skincareThumb from "./assets/category-banners/skincare-beauty-thumb.webp"
import otherHeader from "./assets/category-banners/other-header-retouched.webp"
import otherFooter from "./assets/category-banners/other-footer-retouched.webp"
import otherThumb from "./assets/category-banners/other-thumb-retouched.webp"

const categoryAssets = {
  "Produce": {
    headerImage: produceHeader,
    footerImage: produceFooter,
    thumbnailImage: produceThumb,
  },
  "Frozen Foods": {
    headerImage: frozenHeader,
    footerImage: frozenFooter,
    thumbnailImage: frozenThumb,
  },
  "Desserts": {
    headerImage: dessertsHeader,
    footerImage: dessertsFooter,
    thumbnailImage: dessertsThumb,
  },
  "Seasonings": {
    headerImage: seasoningsHeader,
    footerImage: seasoningsFooter,
    thumbnailImage: seasoningsThumb,
  },
  "Snacks": {
    headerImage: snacksHeader,
    footerImage: snacksFooter,
    thumbnailImage: snacksThumb,
  },
  "Ready-to-eat": {
    headerImage: readytoeatHeader,
    footerImage: readytoeatFooter,
    thumbnailImage: readytoeatThumb,
  },
  "Cheeses": {
    headerImage: cheesesHeader,
    footerImage: cheesesFooter,
    thumbnailImage: cheesesThumb,
  },
  "Bakery": {
    headerImage: bakeryHeader,
    footerImage: bakeryFooter,
    thumbnailImage: bakeryThumb,
  },
  "Dairy": {
    headerImage: dairyHeader,
    headerPosition: "center 45%", // keep the "DAIRY" lettering in frame
    footerImage: dairyFooter,
    thumbnailImage: dairyThumb,
  },
  "Sauces, Dips, and Spreads": {
    headerImage: saucesdipsandspreadsHeader,
    footerImage: saucesdipsandspreadsFooter,
    thumbnailImage: saucesdipsandspreadsThumb,
  },
  "Beverages": {
    headerImage: drinksHeader,
    footerImage: drinksFooter,
    thumbnailImage: drinksThumb,
  },
  "Deli": {
    headerImage: deliHeader,
    footerImage: deliFooter,
    thumbnailImage: deliThumb,
  },
  "Pantry": {
    headerImage: pantryHeader,
    headerPosition: "center 56%", // keep the "Pantry" lettering in frame
    footerImage: pantryFooter,
    thumbnailImage: pantryThumb,
  },
  "Meat and Seafood": {
    headerImage: meatandseafoodHeader,
    footerImage: meatandseafoodFooter,
    thumbnailImage: meatandseafoodThumb,
  },
  "Wines and Liquors": {
    headerImage: winesandliquorsHeader,
    footerImage: winesandliquorsFooter,
    thumbnailImage: winesandliquorsThumb,
  },
  "Plants and Flowers": {
    headerImage: plantsandflowersHeader,
    footerImage: plantsandflowersFooter,
    thumbnailImage: plantsandflowersThumb,
  },
  "Skincare and Beauty": {
    headerImage: skincareHeader,
    titleInImage: true, // the header already spells out the name
    footerImage: skincareFooter,
    thumbnailImage: skincareThumb,
  },
  "Other": {
    headerImage: otherHeader,
    headerPosition: "center 56%", // keep the "Other" lettering in frame
    footerImage: otherFooter,
    thumbnailImage: otherThumb,
  }
  // ...add more
};

export default categoryAssets;
