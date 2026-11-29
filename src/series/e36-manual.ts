export const e36ElectricalManual = {
  title: 'BMW 1995 E36 Electrical Troubleshooting Manual',
  url: 'https://download.bmwland.ru/valera/ETM/ETM_2/data/e36/e36_95.pdf',
  scope: 'BMW of North America, 9/94-on edition. Match the production date and immobilizer version to the circuit.',
};
export const e36RepairManual = 'https://charm.li/BMW/1995/325is%20%28E36%29%20L6-2494cc%202.5L%20DOHC%20%28M50%20TU%29/Repair%20and%20Diagnosis/';
export const e36CatalogSource = 'https://www.bmwpartsdeal.com/1995-bmw-325is-coupe_e36-parts.html';
export const e36Sources = [
  {id:'repair',title:'BMW 1995 325is factory service information',url:e36RepairManual,scope:'US E36 coupe, M50TU. Factory procedures and specifications reproduced by Operation CHARM.',systems:[] as string[]},
  {id:'EWD',title:e36ElectricalManual.title,url:e36ElectricalManual.url,scope:e36ElectricalManual.scope,systems:['electrical']},
  {id:'catalog',title:'1995 325is Coupe parts catalog',url:e36CatalogSource,scope:'Check transmission, production and equipment conditions on each ordering position.',systems:[] as string[]},
];
