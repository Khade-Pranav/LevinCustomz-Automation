import bulb from '../assets/images/LED Bulb 9W.jpg'
import tube from '../assets/images/LED Tube Light.jpg'
import panel from '../assets/images/LED Panel Light.jpg'
import flood from '../assets/images/LED Flood Light.jpg'
import street from '../assets/images/LED Street Light.jpg'
import cob from '../assets/images/LED COB Light.jpg'
import spot from '../assets/images/LED Spot Light.jpg'
import rope from '../assets/images/LED Rope Light.jpg'
import down from '../assets/images/LED Down Light.jpg'
import ceiling from '../assets/images/LED Ceiling Light.jpg'

export const products = [
  { id: 1,  name: "LED Bulb 9W",       category: "Bulb",       stock: 120, distributorPrice: 90,   customerPrice: 120,  image: bulb,    description: "A compact 9W LED bulb delivering bright, energy-efficient illumination. Ideal for homes, offices, and retail spaces with a long lifespan and low heat emission." },
  { id: 2,  name: "LED Tube Light",    category: "Tube",       stock: 80,  distributorPrice: 220,  customerPrice: 260,  image: tube,    description: "High-output LED tube light designed as a direct replacement for fluorescent tubes. Provides uniform, flicker-free light with significantly reduced power consumption." },
  { id: 3,  name: "LED Panel Light",   category: "Panel",      stock: 60,  distributorPrice: 750,  customerPrice: 850,  image: panel,   description: "Slim, surface-mounted LED panel light offering wide-area, glare-free illumination. Perfect for false ceilings in offices, hospitals, and commercial interiors." },
  { id: 4,  name: "LED Flood Light",   category: "Flood",      stock: 35,  distributorPrice: 1200, customerPrice: 1450, image: flood,   description: "Powerful LED flood light built for outdoor and industrial use. Weather-resistant housing with high lumen output makes it ideal for stadiums, warehouses, and facades." },
  { id: 5,  name: "LED Street Light",  category: "Street",     stock: 25,  distributorPrice: 2500, customerPrice: 2900, image: street,  description: "Heavy-duty LED street light engineered for roads, highways, and parking areas. Features a wide beam angle, IP65 rating, and superior energy savings over conventional sodium lamps." },
  { id: 6,  name: "LED COB Light",     category: "COB",        stock: 90,  distributorPrice: 320,  customerPrice: 390,  image: cob,     description: "Chip-on-Board LED light delivering intense, focused brightness from a single compact module. Widely used in track lighting, retail displays, and accent applications." },
  { id: 7,  name: "LED Spot Light",    category: "Spot",       stock: 75,  distributorPrice: 180,  customerPrice: 240,  image: spot,    description: "Directional LED spot light designed to highlight specific areas or objects. Low profile design with adjustable beam angle suits galleries, showrooms, and kitchen counters." },
  { id: 8,  name: "LED Rope Light",    category: "Decorative", stock: 100, distributorPrice: 400,  customerPrice: 480,  image: rope,    description: "Flexible LED rope light perfect for decorative outlining, cove lighting, and festive installations. Durable PVC casing with consistent colour output along the entire length." },
  { id: 9,  name: "LED Down Light",    category: "Downlight",  stock: 50,  distributorPrice: 350,  customerPrice: 420,  image: down,    description: "Recessed LED downlight providing clean, focused illumination for living rooms, corridors, and retail environments. Easy installation with a slim bezel for a modern finish." },
  { id: 10, name: "LED Ceiling Light", category: "Ceiling",    stock: 40,  distributorPrice: 950,  customerPrice: 1100, image: ceiling, description: "Elegant surface-mounted LED ceiling light combining style with efficiency. Suitable for bedrooms, dining areas, and lobbies where ambient, shadow-free lighting is required." },
]
