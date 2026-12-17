import { Component } from '@angular/core';

interface Milestone {
  year: string;
  text: string;
}

@Component({
  selector: 'app-about',
  templateUrl: './about.html',
})
export class AboutComponent {
  readonly milestones: Milestone[] = [
    {
      year: '2011',
      text: 'Dovgal Express (DBA DVL Express) is founded with a visionary outlook by Oleksandr Dovgal, who starts by driving his first truck and envisions a company that prioritizes employee-centric values, modern practices, and innovative approaches to transportation',
    },
    {
      year: '2013',
      text: 'Dovgal Express experiences rapid growth, expanding its operations to include a fleet of 5 trucks. Additionally, the company establishes its first office in Bensenville, IL, marking a significant milestone in its development and establishing a physical presence to serve its growing customer base',
    },
    {
      year: '2016',
      text: 'The office moved to Forest Park, IL. The company started to divide into its own departments: dispatch, safety, accounting, recruiting, etc. We opened the truck repair shop called Markham Truck Center',
    },
    {
      year: '2017',
      text: 'The number of our trucks reached 100 units',
    },
    {
      year: '2018',
      text: 'Our office moved to Markham, IL, in a filly renovated building. We wanted it to be the most comfortable and pleasant work environment for our employees and drivers, so we built a gym massage room, driver’s lounge, laundry, secured parking, etc.',
    },
    {
      year: '2019',
      text: 'The number of our trucks reached 350 units. For our driers, we provide all types of trailers which includes Dry Van, Flatbed, Step Deck, Reefer RNG, and Conestoga. We have a 50 00 sq. ft. storage needs supplemented with a cross-docking station',
    },
    {
      year: '2020',
      text: 'The well-equipped and secured DVL Express terminal is located in Illinois and Pennsylvania. The number of our company contractors has reached 250 people, while the number owner-operators is over a hundred',
    },
    {
      year: '2021',
      text: 'We began implementing our very own TMS software',
    },
  ];
}
