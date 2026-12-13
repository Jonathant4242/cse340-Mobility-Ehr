export const homePage = (req, res) => {
  res.render('home', { title: 'Mobility EHR' });
};

export const aboutPage = (req, res) => {
  res.render('about', { title: 'About Mobility EHR' });
};

export const adminIntakePage = (req, res) => {
  res.render('forms/admin-intake/form', { title: 'New intake request' });
};
