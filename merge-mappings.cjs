const fs = require('fs');

const biology = {
  "phet:color-vision": ["bioearth12_u1_u1l5"], // weak in bio compared to optics
  "phet:density": ["bioearth11_u7_u7l1"], // weak in bio
  "phet:gene-expression-essentials": ["bioearth12_u5_u5l4"], // STRONG bio
  "phet:membrane-transport": ["bioearth10_u1_u1l7"], // STRONG bio
  "phet:molecule-polarity": ["bioearth10_u1_u1l7"], // weak in bio
  "phet:natural-selection": ["bioearth12_u4_u4l3"], // STRONG bio
  "phet:neuron": ["bioearth11_u2_u2l5"], // STRONG bio
  "phet:ph-scale": ["bioearth12_u7_u7l4"] // weak in bio
};

const chemistry = {
  "phet:acid-base-solutions": ["chem11_u8_u8l2"],
  "phet:atomic-interactions": ["chem10_u8_u8l3"],
  "phet:balancing-chemical-equations": ["chem10_u7_u7l3"],
  "phet:balloons-and-static-electricity": ["chem10_u2_u2l2"],
  "phet:beers-law-lab": ["chem10_u1_u1l7"],
  "phet:blackbody-spectrum": ["chem10_u3_u3l1"],
  "phet:build-a-molecule": ["chem10_u7_u7l6"],
  "phet:build-a-nucleus": ["chem12_u4_u4l5"],
  "phet:build-an-atom": ["chem10_u3_u3l1"],
  "phet:concentration": ["chem10_u7_u7l4"],
  "phet:coulombs-law": ["chem10_u2_u2l2"],
  "phet:density": ["chem10_u1_u1l7"],
  "phet:diffusion": ["chem11_u6_u6l2"],
  "phet:energy-forms-and-changes": ["chem12_u2_u2l1"],
  "phet:fourier-making-waves": ["chem10_u3_u3l2"],
  "phet:gas-properties": ["chem11_u6_u6l2"],
  "phet:gases-intro": ["chem11_u6_u6l2"],
  "phet:isotopes-and-atomic-mass": ["chem12_u4_u4l1"],
  "phet:membrane-transport": ["chem12_u6_u6l1"], // already strong in bio, but fine here
  "phet:models-of-the-hydrogen-atom": ["chem10_u3_u3l1"],
  "phet:molarity": ["chem10_u7_u7l7"],
  "phet:molecule-polarity": ["chem10_u8_u8l3"],
  "phet:molecule-shapes": ["chem10_u8_u8l3"],
  "phet:molecule-shapes-basics": ["chem10_u8_u8l3"],
  "phet:molecules-and-light": ["chem10_u3_u3l1"],
  "phet:ph-scale": ["chem11_u8_u8l3"],
  "phet:ph-scale-basics": ["chem11_u8_u8l2"],
  "phet:quantum-coin-toss": ["chem10_u3_u3l2"],
  "phet:quantum-measurement": ["chem10_u3_u3l2"],
  "phet:reactants-products-and-leftovers": ["chem10_u7_u7l4"],
  "phet:rutherford-scattering": ["chem10_u2_u2l1"],
  "phet:states-of-matter": ["chem12_u2_u2l4"],
  "phet:states-of-matter-basics": ["chem12_u2_u2l4"],
  "phet:wave-on-a-string": ["chem10_u3_u3l2"]
};

const physics = {
  "phet:atomic-interactions": ["phy12_u5_u5l1"],
  "phet:balancing-act": ["phy11_u1_u1l1"],
  "phet:balloons-and-static-electricity": ["phy10_u5_u5l1"],
  "phet:bending-light": ["phy11_u5_u5l6"],
  "phet:blackbody-spectrum": ["phy12_u5_u5l7"],
  "phet:build-a-nucleus": ["phy12_u7_u7l1"],
  "phet:build-an-atom": ["phy12_u5_u5l2"],
  "phet:buoyancy": ["phy10_u3_u3l6"],
  "phet:buoyancy-basics": ["phy10_u3_u3l6"],
  "phet:calculus-grapher": ["phy10_u2_u2l3"],
  "phet:capacitor-lab-basics": ["phy10_u5_u5l4"],
  "phet:charges-and-fields": ["phy10_u5_u5l1"],
  "phet:circuit-construction-kit-ac": ["phy12_u2_u2l1"],
  "phet:circuit-construction-kit-ac-virtual-lab": ["phy12_u2_u2l1"],
  "phet:circuit-construction-kit-dc": ["phy11_u8_u8l2"],
  "phet:circuit-construction-kit-dc-virtual-lab": ["phy11_u8_u8l1"],
  "phet:collision-lab": ["phy12_u1_u1l2"],
  "phet:color-vision": ["phy11_u5_u5l1"],
  "phet:coulombs-law": ["phy10_u5_u5l1"],
  "phet:curve-fitting": ["phy10_u1_u1l3"],
  "phet:density": ["phy10_u3_u3l1"],
  "phet:diffusion": ["phy10_u3_u3l1"],
  "phet:energy-forms-and-changes": ["phy10_u4_u4l4"],
  "phet:energy-skate-park": ["phy10_u4_u4l4"],
  "phet:energy-skate-park-basics": ["phy10_u4_u4l4"],
  "phet:faradays-electromagnetic-lab": ["phy11_u9_u9l6"],
  "phet:faradays-law": ["phy11_u9_u9l4"],
  "phet:forces-and-motion-basics": ["phy10_u2_u2l5"],
  "phet:fourier-making-waves": ["phy11_u2_u2l8"],
  "phet:friction": ["phy10_u2_u2l5"],
  "phet:gas-properties": ["phy10_u8_u8l6"],
  "phet:gases-intro": ["phy10_u8_u8l6"],
  "phet:generator": ["phy12_u2_u2l2"],
  "phet:geometric-optics": ["phy11_u5_u5l8"],
  "phet:geometric-optics-basics": ["phy11_u5_u5l8"],
  "phet:gravity-and-orbits": ["phy11_u2_u2l5"],
  "phet:gravity-force-lab": ["phy11_u2_u2l4"],
  "phet:gravity-force-lab-basics": ["phy11_u2_u2l4"],
  "phet:hookes-law": ["phy10_u3_u3l2"],
  "phet:john-travoltage": ["phy10_u5_u5l1"],
  "phet:keplers-laws": ["phy11_u2_u2l5"],
  "phet:magnet-and-compass": ["phy11_u9_u9l1"],
  "phet:magnets-and-electromagnets": ["phy11_u9_u9l1"],
  "phet:masses-and-springs": ["phy11_u2_u2l7"],
  "phet:masses-and-springs-basics": ["phy11_u2_u2l7"],
  "phet:models-of-the-hydrogen-atom": ["phy12_u5_u5l9"],
  "phet:molecules-and-light": ["phy12_u6_u6l1"],
  "phet:my-solar-system": ["phy11_u2_u2l5"],
  "phet:ohms-law": ["phy10_u6_u6l2"],
  "phet:pendulum-lab": ["phy11_u2_u2l7"],
  "phet:plinko-probability": ["phy10_u1_u1l1"],
  "phet:projectile-data-lab": ["phy12_u1_u1l7"],
  "phet:projectile-motion": ["phy12_u1_u1l7"],
  "phet:quantum-coin-toss": ["phy12_u6_u6l4"],
  "phet:quantum-measurement": ["phy12_u6_u6l4"],
  "phet:resistance-in-a-wire": ["phy10_u6_u6l2"],
  "phet:rutherford-scattering": ["phy12_u5_u5l6"],
  "phet:states-of-matter": ["phy10_u3_u3l1"],
  "phet:states-of-matter-basics": ["phy10_u3_u3l1"],
  "phet:under-pressure": ["phy10_u3_u3l4"],
  "phet:vector-addition": ["phy10_u1_u1l6"],
  "phet:wave-interference": ["phy11_u2_u2l9"],
  "phet:wave-on-a-string": ["phy11_u4_u4l4"],
  "phet:waves-intro": ["phy11_u2_u2l8"]
};

// Filter out the weak biology cross-matches
const strictBiology = { ...biology };
delete strictBiology["phet:color-vision"];
delete strictBiology["phet:density"];
delete strictBiology["phet:molecule-polarity"];
delete strictBiology["phet:ph-scale"];

const merged = {};

// We merge by combining arrays if a simulation is genuinely strong in multiple subjects.
// Or, if it's already in the merged dictionary, we append the new lesson to the array.
function addToMerged(source) {
    for (const [key, lessons] of Object.entries(source)) {
        if (!merged[key]) {
            merged[key] = [...lessons];
        } else {
            // Append avoiding duplicates
            for (const l of lessons) {
                if (!merged[key].includes(l)) {
                    merged[key].push(l);
                }
            }
        }
    }
}

// Add in order of strictness/importance
addToMerged(strictBiology);
addToMerged(physics);
addToMerged(chemistry);

fs.writeFileSync('phet-lessons-mapping.json', JSON.stringify(merged, null, 2), 'utf-8');
console.log('Fixed overlapping mappings. Re-saved phet-lessons-mapping.json.');
