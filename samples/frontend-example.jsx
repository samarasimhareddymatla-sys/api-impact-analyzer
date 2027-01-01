const name = user.name;
const email = user.email;
const salary = user.salary.toFixed(2);
const pin = user.address.pincode;
const tags = user.skills.map(skill => <li key={skill}>{skill}</li>);
